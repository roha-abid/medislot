const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, authorize, doctorOnly } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const auth = require('../controllers/authController');
const admin = require('../controllers/adminController');
const users = require('../controllers/userController');
const caregivers = require('../controllers/caregiverController');
const prescriptions = require('../controllers/prescriptionController');
const medications = require('../controllers/medicationController');
const doses = require('../controllers/doseController');
const adherence = require('../controllers/adherenceController');
const refills = require('../controllers/refillController');
const notifications = require('../controllers/notificationController');

const router = express.Router();

// ---------- reusable validators ----------
const idParam = (name = 'id') => param(name).isMongoId().withMessage('Invalid ID');
const pageQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be from 1 to 50'),
];
const email = (field = 'email') => body(field).isString().trim().isEmail().withMessage('A valid email is required').toLowerCase();
const password = (field = 'password') =>
  body(field).isString().withMessage('Password is required').isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters')
    .matches(/[A-Za-z]/).withMessage('Password needs a letter').matches(/\d/).withMessage('Password needs a number');

// ---------- health ----------
router.get('/health', (req, res) => res.json({ success: true, message: 'MediSlot API is running', data: { time: new Date().toISOString() } }));

// ---------- auth & profile ----------
router.post('/auth/register', authLimiter, [
  body('name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2 to 60 characters'),
  email(), password(),
  body('role').isIn(['patient', 'doctor', 'caregiver']).withMessage('Role must be patient, doctor or caregiver'),
  body('phone').optional({ values: 'falsy' }).isString().isLength({ max: 20 }).withMessage('Phone is too long'),
  body('specialization').if(body('role').equals('doctor')).isString().trim().notEmpty().withMessage('Specialization is required for doctors'),
  body('licenseNumber').if(body('role').equals('doctor')).isString().trim().notEmpty().withMessage('License number is required for doctors'),
  body('timezone').optional().isString().withMessage('Invalid timezone'),
], validate, auth.register);
router.post('/auth/login', authLimiter, [email(), body('password').isString().notEmpty().withMessage('Password is required')], validate, auth.login);
router.get('/auth/me', protect, auth.me);
router.put('/auth/profile', protect, [
  body('name').optional().isString().trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2 to 60 characters'),
  body('phone').optional({ values: 'falsy' }).isString().isLength({ max: 20 }).withMessage('Phone is too long'),
  body('timezone').optional().isString().withMessage('Invalid timezone'),
], validate, auth.updateProfile);
router.put('/auth/change-password', protect, [body('currentPassword').isString().notEmpty().withMessage('Current password is required'), password('newPassword')], validate, auth.changePassword);

// ---------- admin ----------
router.get('/admin/users', protect, authorize('admin'), [
  ...pageQuery,
  query('role').optional().isIn(['patient', 'doctor', 'caregiver', 'admin']).withMessage('Invalid role'),
  query('isVerified').optional().isBoolean().withMessage('isVerified must be true or false'),
  query('isActive').optional().isBoolean().withMessage('isActive must be true or false'),
], validate, admin.listUsers);
router.patch('/admin/users/:id/verify', protect, authorize('admin'), [idParam()], validate, admin.verifyDoctor);
router.patch('/admin/users/:id/status', protect, authorize('admin'), [idParam(), body('isActive').isBoolean({ strict: true }).withMessage('isActive must be true or false')], validate, admin.setStatus);
router.get('/admin/stats', protect, authorize('admin'), admin.stats);

// ---------- patient search (doctor) ----------
router.get('/users/patients/search', protect, ...doctorOnly, [query('email').isString().trim().isEmail().withMessage('A valid email is required')], validate, users.searchPatient);

// ---------- caregiver links ----------
router.post('/caregiver-links', protect, authorize('patient'), [email()], validate, caregivers.invite);
router.get('/caregiver-links', protect, authorize('patient', 'caregiver'), caregivers.list);
router.patch('/caregiver-links/:id/accept', protect, authorize('caregiver'), [idParam()], validate, caregivers.accept);
router.delete('/caregiver-links/:id', protect, authorize('patient', 'caregiver'), [idParam()], validate, caregivers.remove);

// ---------- prescriptions ----------
const medicationBody = (prefix = '') => [
  body(`${prefix}name`).isString().trim().notEmpty().withMessage('Medicine name is required'),
  body(`${prefix}dosage`).isString().trim().notEmpty().withMessage('Dosage is required'),
];
router.post('/prescriptions', protect, ...doctorOnly, [
  body('patientId').isMongoId().withMessage('A valid patientId is required'),
  body('diagnosis').optional({ values: 'falsy' }).isString().isLength({ max: 200 }).withMessage('Diagnosis is up to 200 characters'),
  body('notes').optional({ values: 'falsy' }).isString().isLength({ max: 500 }).withMessage('Notes are up to 500 characters'),
  body('startDate').optional({ values: 'falsy' }).isISO8601().withMessage('startDate must be a date (YYYY-MM-DD)'),
  body('medications').isArray({ min: 1, max: 10 }).withMessage('Add 1 to 10 medicines'),
], validate, prescriptions.create);
router.get('/prescriptions', protect, authorize('patient', 'doctor'), (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), [
  ...pageQuery, query('status').optional().isIn(['active', 'completed', 'cancelled']).withMessage('Invalid status'),
], validate, prescriptions.list);
router.get('/prescriptions/:id', protect, authorize('patient', 'doctor'), [idParam()], validate, prescriptions.getOne);
router.patch('/prescriptions/:id', protect, ...doctorOnly, [
  idParam(),
  body('status').optional().isIn(['cancelled', 'completed']).withMessage('status must be cancelled or completed'),
  body('notes').optional().isString().isLength({ max: 500 }).withMessage('Notes are up to 500 characters'),
  body('diagnosis').optional().isString().isLength({ max: 200 }).withMessage('Diagnosis is up to 200 characters'),
], validate, prescriptions.update);
router.post('/prescriptions/:id/medications', protect, ...doctorOnly, [idParam(), ...medicationBody()], validate, prescriptions.addMedication);

// ---------- medications ----------
router.get('/medications', protect, authorize('patient', 'doctor', 'caregiver'), [
  ...pageQuery,
  query('patientId').optional().isMongoId().withMessage('Invalid patientId'),
  query('status').optional().isIn(['active', 'paused', 'completed', 'stopped']).withMessage('Invalid status'),
], validate, (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), medications.list);
router.get('/medications/:id', protect, authorize('patient', 'doctor', 'caregiver'), [idParam()], validate, (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), medications.getOne);
router.patch('/medications/:id', protect, ...doctorOnly, [
  idParam(),
  body('status').optional().isIn(['active', 'paused', 'stopped', 'completed']).withMessage('Invalid status'),
  body('instructions').optional().isString().isLength({ max: 120 }).withMessage('Instructions are up to 120 characters'),
  body('refillThresholdDays').optional().isInt({ min: 0, max: 30 }).withMessage('Refill limit must be 0 to 30 days'),
], validate, medications.update);

// ---------- doses ----------
router.get('/doses/today', protect, authorize('patient'), doses.today);
router.get('/doses', protect, authorize('patient', 'doctor', 'caregiver'), [
  ...pageQuery,
  query('patientId').optional().isMongoId().withMessage('Invalid patientId'),
  query('medication').optional().isMongoId().withMessage('Invalid medication id'),
  query('status').optional().isIn(['pending', 'taken', 'missed']).withMessage('Invalid status'),
  query('from').optional().isISO8601().withMessage('from must be a date'),
  query('to').optional().isISO8601().withMessage('to must be a date'),
], validate, (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), doses.history);
router.patch('/doses/:id/take', protect, authorize('patient'), [idParam()], validate, doses.take);

// ---------- adherence ----------
const rangeQuery = [
  query('days').optional().isInt({ min: 1, max: 365 }).withMessage('days must be 1 to 365'),
  query('from').optional().isISO8601().withMessage('from must be a date'),
  query('to').optional().isISO8601().withMessage('to must be a date'),
];
router.get('/adherence/me', protect, authorize('patient'), rangeQuery, validate, adherence.mine);
router.get('/adherence/patients', protect, ...doctorOnly, adherence.patients);
router.get('/adherence/patients/:patientId', protect, authorize('doctor', 'caregiver'), [idParam('patientId'), ...rangeQuery], validate, (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), adherence.patientDetail);

// ---------- refills ----------
router.post('/refills', protect, authorize('patient'), [body('medicationId').isMongoId().withMessage('A valid medicationId is required')], validate, refills.create);
router.get('/refills', protect, authorize('patient', 'doctor'), [...pageQuery, query('status').optional().isIn(['pending', 'approved', 'rejected']).withMessage('Invalid status')], validate, (req, res, next) => (req.user.role === 'doctor' ? doctorOnly[1](req, res, next) : next()), refills.list);
router.patch('/refills/:id/approve', protect, ...doctorOnly, [
  idParam(),
  body('quantity').isInt({ min: 1, max: 5000 }).withMessage('Quantity must be a positive whole number').toInt(),
  body('doctorNote').optional({ values: 'falsy' }).isString().isLength({ max: 300 }).withMessage('Note is up to 300 characters'),
], validate, refills.approve);
router.patch('/refills/:id/reject', protect, ...doctorOnly, [
  idParam(),
  body('doctorNote').isString().trim().notEmpty().withMessage('A note is required when rejecting').isLength({ max: 300 }).withMessage('Note is up to 300 characters'),
], validate, refills.reject);

// ---------- notifications ----------
router.get('/notifications', protect, [...pageQuery, query('unread').optional().isBoolean().withMessage('unread must be true or false')], validate, notifications.list);
router.patch('/notifications/read-all', protect, notifications.markAllRead); // must be before /:id/read
router.patch('/notifications/:id/read', protect, [idParam()], validate, notifications.markRead);

module.exports = router;
