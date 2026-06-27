import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema({
  uploadId: { type: String, required: true, unique: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  roomId: { type: String, required: true },
  filename: { type: String, required: true },
  status: { type: String, default: 'uploading' },
  createdAt: { type: Date, default: Date.now }
});

export const Media = mongoose.model('Media', mediaSchema);
