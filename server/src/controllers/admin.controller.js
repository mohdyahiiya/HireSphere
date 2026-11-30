import ContactMessage from '../models/ContactMessage.js';

const contactMessageFields = 'name email topic message createdAt isRead readAt';

function serializeContactMessage(message) {
  return {
    _id: message._id.toString(),
    name: message.name,
    email: message.email,
    subject: message.topic,
    message: message.message,
    submittedAt: message.createdAt,
    isRead: Boolean(message.isRead),
    readAt: message.readAt || null,
  };
}

export async function listContactMessages(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const [messages, total] = await Promise.all([
    ContactMessage.find({})
      .select(contactMessageFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ContactMessage.countDocuments({}),
  ]);

  return res.status(200).json({
    success: true,
    messages: messages.map(serializeContactMessage),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}

export async function updateContactMessageReadStatus(req, res) {
  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        isRead: req.body.isRead,
        readAt: req.body.isRead ? new Date() : null,
      },
    },
    { new: true, runValidators: true },
  ).select(contactMessageFields).lean();

  if (!message) {
    return res.status(404).json({ success: false, message: 'Contact message not found.' });
  }

  return res.status(200).json({
    success: true,
    contactMessage: serializeContactMessage(message),
  });
}
