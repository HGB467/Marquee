import sys
import gi
gi.require_version('Gst', '1.0')
from gi.repository import Gst, GLib

def main(video_path, ip, rtp_port, rtcp_port, pt, audio_rtp_port, audio_pt):
    Gst.init(None)

    pipeline = Gst.Pipeline.new("pipeline")
    
    src = Gst.ElementFactory.make("filesrc", "src")
    src.set_property("location", video_path)
    
    decodebin = Gst.ElementFactory.make("decodebin", "decodebin")
    
    # --- Video Branch ---
    videoconvert = Gst.ElementFactory.make("videoconvert", "videoconvert")
    x264enc = Gst.ElementFactory.make("x264enc", "enc")
    Gst.util_set_object_arg(x264enc, "tune", "zerolatency")
    Gst.util_set_object_arg(x264enc, "speed-preset", "ultrafast")
    x264enc.set_property("key-int-max", 30)
    x264enc.set_property("bitrate", 2000)
    
    capsfilter = Gst.ElementFactory.make("capsfilter", "capsfilter")
    capsfilter.set_property("caps", Gst.Caps.from_string("video/x-h264, profile=constrained-baseline"))
    
    parse = Gst.ElementFactory.make("h264parse", "parse")
    parse.set_property("config-interval", 1)
    
    pay = Gst.ElementFactory.make("rtph264pay", "pay")
    pay.set_property("pt", int(pt))
    pay.set_property("ssrc", 1111)
    pay.set_property("config-interval", 1)
    
    queue = Gst.ElementFactory.make("queue", "queue")
    queue.set_property("max-size-time", 3000000000) # 3s smoothing
    
    rtp_sink = Gst.ElementFactory.make("udpsink", "rtp_sink")
    rtp_sink.set_property("host", ip)
    rtp_sink.set_property("port", int(rtp_port))
    rtp_sink.set_property("sync", True)
    rtp_sink.set_property("async", False)
    
    # --- Audio Branch ---
    audioconvert = Gst.ElementFactory.make("audioconvert", "audioconvert")
    audioresample = Gst.ElementFactory.make("audioresample", "audioresample")
    
    audio_caps = Gst.ElementFactory.make("capsfilter", "audio_caps")
    audio_caps.set_property("caps", Gst.Caps.from_string("audio/x-raw, rate=48000, channels=2"))
    
    opusenc = Gst.ElementFactory.make("opusenc", "opusenc")
    opusenc.set_property("audio-type", 2049) # Generic audio
    
    opuspay = Gst.ElementFactory.make("rtpopuspay", "opuspay")
    opuspay.set_property("pt", int(audio_pt))
    opuspay.set_property("ssrc", 2222)
    
    audio_queue = Gst.ElementFactory.make("queue", "audio_queue")
    audio_queue.set_property("max-size-time", 3000000000)
    
    audio_sink = Gst.ElementFactory.make("udpsink", "audio_sink")
    audio_sink.set_property("host", ip)
    audio_sink.set_property("port", int(audio_rtp_port))
    audio_sink.set_property("sync", True)
    audio_sink.set_property("async", False)

    # Add elements to pipeline
    for e in [src, decodebin, videoconvert, x264enc, capsfilter, parse, queue, pay, rtp_sink]:
        pipeline.add(e)
        
    for e in [audioconvert, audioresample, audio_caps, opusenc, opuspay, audio_queue, audio_sink]:
        pipeline.add(e)
        
    src.link(decodebin)
    
    def on_autoplug_select(dbin, pad, caps, factory):
        name = factory.get_name()
        if name.startswith("v4l2") or name.startswith("nv") or name.startswith("vaapi"):
            print(f"Skipping incompatible hardware decoder: {name}", flush=True)
            return 2 # GST_AUTOPLUG_SELECT_SKIP
        return 0 # GST_AUTOPLUG_SELECT_TRY

    decodebin.connect("autoplug-select", on_autoplug_select)
    
    def on_pad_added(element, new_pad):
        caps = new_pad.query_caps(None)
        struct = caps.get_structure(0)
        name = struct.get_name()
        
        print(f"Decodebin added pad: {name}", flush=True)
        if name == "video/x-raw":
            sink_pad = videoconvert.get_static_pad("sink")
            if not sink_pad.is_linked():
                new_pad.link(sink_pad)
                print("Linked video pad to videoconvert", flush=True)
        elif name == "audio/x-raw":
            sink_pad = audioconvert.get_static_pad("sink")
            if not sink_pad.is_linked():
                new_pad.link(sink_pad)
                print("Linked audio pad to audioconvert", flush=True)
        else:
            fakesink = Gst.ElementFactory.make("fakesink", None)
            pipeline.add(fakesink)
            fakesink.sync_state_with_parent()
            new_pad.link(fakesink.get_static_pad("sink"))
            print(f"Linked ignored pad {name} to fakesink", flush=True)

    decodebin.connect("pad-added", on_pad_added)
    
    # Link video
    videoconvert.link(x264enc)
    x264enc.link(capsfilter)
    capsfilter.link(parse)
    parse.link(queue)
    queue.link(pay)
    pay.link(rtp_sink)
    
    # Link audio
    audioconvert.link(audioresample)
    audioresample.link(audio_caps)
    audio_caps.link(opusenc)
    opusenc.link(audio_queue)
    audio_queue.link(opuspay)
    opuspay.link(audio_sink)

    loop = GLib.MainLoop()
    
    # --- IPC Implementation ---
    import json
    import threading

    should_loop = [False]

    def report_progress():
        success_pos, position = pipeline.query_position(Gst.Format.TIME)
        success_dur, duration = pipeline.query_duration(Gst.Format.TIME)
        if success_pos and success_dur:
            print(json.dumps({
                "event": "progress", 
                "position": position / Gst.SECOND, 
                "duration": duration / Gst.SECOND
            }), flush=True)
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
    
    print(f"Starting transcode pipeline for {video_path}", flush=True)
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
