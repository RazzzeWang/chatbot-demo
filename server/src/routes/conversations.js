import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import * as db from '../services/database.js';

const router = Router();

// List conversations
router.get('/', (req, res) => {
  res.json({ conversations: db.listConversations() });
});

// Create conversation
router.post('/', (req, res) => {
  const { title } = req.body;
  const conversation = db.createConversation(uuidv4(), title);
  res.status(201).json({ conversation });
});

// Get conversation
router.get('/:id', (req, res) => {
  const conversation = db.getConversation(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  res.json({ conversation });
});

// Delete conversation
router.delete('/:id', (req, res) => {
  const conversation = db.getConversation(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  db.deleteConversation(req.params.id);
  res.json({ success: true, message: 'Conversation deleted' });
});

// Get messages for a conversation
router.get('/:id/messages', (req, res) => {
  const conversation = db.getConversation(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  res.json({ messages: conversation.messages });
});

export { router as conversationRouter };
