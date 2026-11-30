import ContactMessage from '../models/ContactMessage.js';

export async function createContactMessage(req, res) {
  await ContactMessage.create({
    name: req.body.name,
    email: req.body.email,
    topic: req.body.topic,
    message: req.body.message,
  });

  return res.status(201).json({
    success: true,
    message: 'Thanks for reaching out. Your message has been received.',
  });
}
