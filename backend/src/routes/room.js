import express from 'express';
import { getUserRooms, getRoomState, createRoom } from '../controllers/roomController.js';
import { authMiddleware } from './auth.js';
import { isValidRoomId } from '../utils/validation.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', getUserRooms);
router.post('/', createRoom);
router.get(
  '/:roomId',
  (req, res, next) => {
    if (!isValidRoomId(req.params.roomId)) {
      return res.status(400).json({ error: 'Invalid room id' });
    }
    next();
  },
  getRoomState
);

export default router;
