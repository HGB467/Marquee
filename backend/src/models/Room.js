import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema({
  roomId: { type: String, required: true, unique: true },
  name: { type: String, default: 'Untitled room', maxlength: 80 },
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  currentMediaId: { type: String },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now }
});

export const RoomModel = mongoose.model('Room', roomSchema);
