const Notification = require('../models/Notification');

async function notify(recipient, type, message, extra = {}) {
  return Notification.create({ recipient, type, message, ...extra });
}

async function notifyMany(recipients, type, message, extra = {}) {
  if (!recipients.length) return [];
  return Notification.insertMany(recipients.map((recipient) => ({ recipient, type, message, ...extra })));
}

module.exports = { notify, notifyMany };
