import { RoomModel } from '../models/Room.js';
import { Media } from '../models/Media.js';
import { getMembers, getMemberCount, isLive } from '../core/presence.js';
import { sanitizeText } from '../utils/validation.js';

export const getUserRooms = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const rooms = await RoomModel.find({
      $or: [{ creator: userId }, { participants: userId }],
    })
      .populate('creator', 'username')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = rooms.map((room) => ({
      roomId: room.roomId,
      name: room.name || 'Untitled room',
      hostUsername: room.creator?.username || 'Unknown',
      isHost: room.creator?._id?.toString() === userId,
      live: isLive(room.roomId),
      memberCount: getMemberCount(room.roomId),
      members: getMembers(room.roomId),
    }));

    res.json({ rooms: formatted });
  } catch (err) {
    next(err);
  }
};

export const createRoom = async (req, res, next) => {
  try {
    const name = sanitizeText(req.body?.name, 80) || 'Untitled room';
    const roomId = `${Math.random().toString(36).slice(2, 8)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const room = await RoomModel.create({ roomId, name, creator: req.user.id });
    res.status(201).json({ room: { roomId: room.roomId, name: room.name } });
  } catch (err) {
    next(err);
  }
};

export const getRoomState = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const room = await RoomModel.findOne({ roomId })
      .populate('creator', 'username')
      .lean();

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const mediaList = await Media.find({ roomId }).sort({ createdAt: -1 }).lean();

    res.json({
      room: {
        roomId: room.roomId,
        name: room.name || 'Untitled room',
        hostId: room.creator?._id?.toString() || null,
        hostUsername: room.creator?.username || 'Unknown',
        currentMediaId: room.currentMediaId,
        members: getMembers(room.roomId),
        memberCount: getMemberCount(room.roomId),
      },
      media: mediaList.map((m) => ({
        uploadId: m.uploadId,
        filename: m.filename,
        status: m.status,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};
