const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const { queryOne } = require('../config/db.config');

const BASE_DIR = '/home/trajecto/upload1.git-cash.com';
const BASE_URL = 'https://upload1.git-cash.com';
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const folders = {
  avatar: path.join(BASE_DIR, 'avatar'),
  logos: path.join(BASE_DIR, 'logos'),
  ids: path.join(BASE_DIR, 'ids'),
  documents: path.join(BASE_DIR, 'documents')
};

Object.values(folders).forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedImages = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const allowedDocs = ['application/pdf'];

  if (
    allowedImages.includes(file.mimetype) ||
    allowedDocs.includes(file.mimetype)
  ) {
    return cb(null, true);
  }

  cb(new Error('Only images or PDF allowed'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE }
});

exports.uploadProfileFiles = upload.fields([
  { name: 'profile_image', maxCount: 1 },
  { name: 'national_id_file', maxCount: 1 },
  { name: 'company_logo', maxCount: 1 },
  { name: 'verification_document', maxCount: 1 }
]);

exports.processProfileFiles = async (req, res, next) => {
  try {
    if (!req.files) return next();

    const user = await queryOne('SELECT role FROM users WHERE id = ?', [
      req.user.id
    ]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const saveImage = async (buffer, folder, filename) => {
      const fullPath = path.join(folders[folder], filename);
      await sharp(buffer)
        .resize(600, 600, { fit: 'cover' })
        .toFormat('jpeg')
        .jpeg({ quality: 85 })
        .toFile(fullPath);
      return `${BASE_URL}/${folder}/${filename}`;
    };

    const savePDF = (buffer, folder, filename) => {
      const fullPath = path.join(folders[folder], filename);
      fs.writeFileSync(fullPath, buffer);
      return `${BASE_URL}/${folder}/${filename}`;
    };

    const deleteOldFile = url => {
      if (!url) return;
      const relative = url.replace(BASE_URL + '/', '');
      const absolute = path.join(BASE_DIR, relative);
      if (fs.existsSync(absolute)) fs.unlinkSync(absolute);
    };

    // ==============================
    // DEVELOPER
    // ==============================
    if (user.role === 'developer') {
      const profile = await queryOne(
        'SELECT profile_image, national_id_file FROM developer_profiles WHERE user_id = ?',
        [req.user.id]
      );

      if (req.files.profile_image) {
        deleteOldFile(profile?.profile_image);
        const filename = `avatar-${req.user.id}-${Date.now()}.jpeg`;
        req.body.profile_image = await saveImage(
          req.files.profile_image[0].buffer,
          'avatar',
          filename
        );
      }

      if (req.files.national_id_file) {
        deleteOldFile(profile?.national_id_file);
        const filename = `id-${req.user.id}-${Date.now()}.pdf`;
        req.body.national_id_file = savePDF(
          req.files.national_id_file[0].buffer,
          'ids',
          filename
        );
      }
    }

    // ==============================
    // ORGANIZATION
    // ==============================
    if (user.role === 'organization') {
      const profile = await queryOne(
        'SELECT company_logo, verification_document FROM organization_profiles WHERE user_id = ?',
        [req.user.id]
      );

      if (req.files.company_logo) {
        deleteOldFile(profile?.company_logo);
        const filename = `logo-${req.user.id}-${Date.now()}.jpeg`;
        req.body.company_logo = await saveImage(
          req.files.company_logo[0].buffer,
          'logos',
          filename
        );
      }

      if (req.files.verification_document) {
        deleteOldFile(profile?.verification_document);
        const filename = `doc-${req.user.id}-${Date.now()}.pdf`;
        req.body.verification_document = savePDF(
          req.files.verification_document[0].buffer,
          'documents',
          filename
        );
      }
    }

    next();
  } catch (err) {
    console.error('processProfileFiles error:', err);
    res.status(500).json({ error: 'File processing failed' });
  }
};
