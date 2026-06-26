import sys
import json
import threading
import gi

gi.require_version('Gst', '1.0')
from gi.repository import Gst, GLib

def main(video_path, ip, rtp_port, rtcp_port, pt, audio_rtp_port, audio_pt):
    Gst.init(None)

    pipeline = Gst.Pipeline.new("pipeline")
    src = Gst.ElementFactory.make("filesrc", "src")
    src.set_property("location", video_path)
    
    demux = Gst.ElementFactory.make("matroskademux", "demux")
    
    v_queue = Gst.ElementFactory.make("queue", "v_queue")
    v_parse = Gst.ElementFactory.make("h264parse", "v_parse")
    
    v_caps = Gst.ElementFactory.make("capsfilter", "v_caps")
    caps = Gst.Caps.from_string("video/x-h264, stream-format=byte-stream")
    v_caps.set_property("caps", caps)
    
    v_pay = Gst.ElementFactory.make("rtph264pay", "v_pay")
    v_pay.set_property("pt", int(pt))
    v_pay.set_property("ssrc", 1111)
    v_pay.set_property("config-interval", -1)
    v_sink = Gst.ElementFactory.make("udpsink", "v_sink")
    v_sink.set_property("host", ip)
    v_sink.set_property("port", int(rtp_port))
    v_sink.set_property("sync", True)
    
    a_queue = Gst.ElementFactory.make("queue", "a_queue")
    a_parse = Gst.ElementFactory.make("opusparse", "a_parse")
    a_pay = Gst.ElementFactory.make("rtpopuspay", "a_pay")
    a_pay.set_property("pt", int(audio_pt))
    a_pay.set_property("ssrc", 2222)
    a_sink = Gst.ElementFactory.make("udpsink", "a_sink")
    a_sink.set_property("host", ip)
    a_sink.set_property("port", int(audio_rtp_port))
    a_sink.set_property("sync", True)
    
    for e in [src, demux, v_queue, v_parse, v_caps, v_pay, v_sink, a_queue, a_parse, a_pay, a_sink]:
        pipeline.add(e)
        
    src.link(demux)
    v_queue.link(v_parse)
    v_parse.link(v_caps)
    v_caps.link(v_pay)
    v_pay.link(v_sink)
    
    a_queue.link(a_parse)
    a_parse.link(a_pay)
    a_pay.link(a_sink)
    
    def on_pad_added(element, pad):
        caps = pad.query_caps(None)
        struct = caps.get_structure(0)
        name = struct.get_name()
        print(f"Demux added pad with caps: {name}", flush=True)
        
        if name.startswith("video/x-h264"):
            res = pad.link(v_queue.get_static_pad("sink"))
            print(f"Linked video pad: {res}", flush=True)
        elif name.startswith("audio/x-opus"):
            res = pad.link(a_queue.get_static_pad("sink"))
            print(f"Linked audio pad: {res}", flush=True)
            
    demux.connect("pad-added", on_pad_added)

    should_loop = [False]
    loop = GLib.MainLoop()
    
    def report_progress():
        if pipeline.get_state(0)[1] == Gst.State.PLAYING:
            success, position = pipeline.query_position(Gst.Format.TIME)
            success_duration, duration = pipeline.query_duration(Gst.Format.TIME)
            if success and success_duration:
                pos_sec = position / Gst.SECOND
                dur_sec = duration / Gst.SECOND
                msg = {
                    "event": "progress",
                    "position": pos_sec,
                    "duration": dur_sec
                }
                print(json.dumps(msg), flush=True)
        return True

    GLib.timeout_add(1000, report_progress)

    def stdin_thread():
        for line in sys.stdin:
            try:
                cmd = json.loads(line.strip())
                action = cmd.get("action")
                
                def apply_action(a=action, c=cmd):
                    if a == "pause":
                        pipeline.set_state(Gst.State.PAUSED)
                    elif a == "play":
                        pipeline.set_state(Gst.State.PLAYING)
                    elif a == "seek":
                        pos = float(c.get("position", 0))
                        print(f"Executing seek to {pos}s", flush=True)
                        was_playing = (pipeline.get_state(0)[1] == Gst.State.PLAYING)
                        pipeline.set_state(Gst.State.PAUSED)
                        pipeline.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH | Gst.SeekFlags.KEY_UNIT, int(pos * Gst.SECOND))
                        pipeline.get_state(Gst.CLOCK_TIME_NONE)
                        if was_playing:
                            pipeline.set_state(Gst.State.PLAYING)
                    elif a == "loop":
                        should_loop[0] = bool(c.get("loop", False))
                        print(f"Loop state updated to {should_loop[0]}", flush=True)
                    return False
                    
                GLib.idle_add(apply_action)
            except Exception as e:
                print(f"Stdin error: {e}", file=sys.stderr)
                
    t = threading.Thread(target=stdin_thread, daemon=True)
    t.start()
    
    def on_message(bus, message):
        t = message.type
        if t == Gst.MessageType.EOS:
            print("End of stream", flush=True)
            if should_loop[0]:
                print("Looping back to 0", flush=True)
                pipeline.set_state(Gst.State.PAUSED)
                pipeline.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH | Gst.SeekFlags.KEY_UNIT, 0)
                pipeline.get_state(Gst.CLOCK_TIME_NONE)
                pipeline.set_state(Gst.State.PLAYING)
            else:
                loop.quit()
        elif t == Gst.MessageType.ERROR:
            err, debug = message.parse_error()
            print(f"Error: {err}, {debug}", flush=True)
            loop.quit()

    bus = pipeline.get_bus()
    bus.add_signal_watch()
    bus.connect("message", on_message)
    
    print(f"Starting playback pipeline for {video_path}", flush=True)
    print(f"Video RTP -> {ip}:{rtp_port} | Audio RTP -> {ip}:{audio_rtp_port}", flush=True)
    
    pipeline.set_state(Gst.State.PLAYING)
    
    try:
        loop.run()
    except KeyboardInterrupt:
        pass
    
    pipeline.set_state(Gst.State.NULL)

if __name__ == "__main__":
    if len(sys.argv) < 8:
        print("Usage: python gst-producer.py <video_path> <ip> <rtp_port> <rtcp_port> <pt> <audio_rtp_port> <audio_pt>")
        sys.exit(1)
    
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6], sys.argv[7])
