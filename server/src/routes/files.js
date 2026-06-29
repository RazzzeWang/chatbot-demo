import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { config, API_PREFIX } from '../config.js';
import { extractDocumentText } from '../services/fileProcessor.js';
import * as db from '../services/database.js';

const router = Router();

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let subDir = 'files';
    if (file.mimetype.startsWith('image/')) subDir = 'images';
    else if (file.mimetype === 'application/pdf') subDir = 'docs';
    cb(null, path.join(config.upload.baseDir, subDir));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSize },
  fileFilter: (req, file, cb) => {
    if (config.upload.allowedTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`File type ${file.mimetype} not allowed`));
  },
});

// Upload file
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const fileId = uuidv4();
    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const isImage = req.file.destination.includes('images');
    const isDoc = req.file.destination.includes('docs');
    const subDir = isImage ? 'images' : isDoc ? 'docs' : 'files';

    // Create file record
    const fileInfo = {
      id: fileId,
      originalName,
      fileName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
      relativePath: `${API_PREFIX}/uploads/${subDir}/${req.file.filename}`,
      uploadedAt: new Date().toISOString(),
      processed: false,
      extractedContent: null,
    };

    // Extract content
    try {
      fileInfo.extractedContent = await extractDocumentText(fileInfo.path, fileInfo.mimeType);
      fileInfo.processed = true;
    } catch (extractErr) {
      console.warn('Content extraction warning:', extractErr.message);
      fileInfo.extractedContent = `[Content extraction not available for this file type]`;
    }

    // Save to database
    db.createFile(fileInfo);

    res.json({
      success: true,
      file: {
        id: fileInfo.id,
        originalName: fileInfo.originalName,
        mimeType: fileInfo.mimeType,
        size: fileInfo.size,
        relativePath: fileInfo.relativePath,
        uploadedAt: fileInfo.uploadedAt,
        processed: fileInfo.processed,
      },
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed', message: err.message });
  }
});

// List all files
router.get('/', (req, res) => {
  res.json({ files: db.listFiles() });
});

// Get single file info
router.get('/:id', (req, res) => {
  const file = db.getFile(req.params.id);
  if (!file) return res.status(404).json({ error: 'File not found' });
  res.json({
    file: {
      id: file.id,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      relativePath: file.relativePath,
      uploadedAt: file.uploadedAt,
      processed: file.processed,
    },
  });
});

// Rename file
router.put('/:id', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });

  const file = db.getFile(req.params.id);
  if (!file) return res.status(404).json({ error: 'File not found' });

  const ext = path.extname(file.originalName);
  const newName = name.endsWith(ext) ? name : `${name}${ext}`;
  const updated = db.updateFileName(req.params.id, newName);

  res.json({
    success: true,
    file: {
      id: updated.id,
      originalName: updated.originalName,
      mimeType: updated.mimeType,
      size: updated.size,
      relativePath: updated.relativePath,
      uploadedAt: updated.uploadedAt,
      processed: updated.processed,
    },
  });
});

// Delete file
router.delete('/:id', (req, res) => {
  const file = db.getFile(req.params.id);
  if (!file) return res.status(404).json({ error: 'File not found' });

  // Delete physical file
  try { if (fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch {}

  db.deleteFileById(req.params.id);
  res.json({ success: true, message: 'File deleted' });
});

// Download file
router.get('/:id/download', (req, res) => {
  const file = db.getFile(req.params.id);
  if (!file) return res.status(404).json({ error: 'File not found' });
  if (!fs.existsSync(file.path)) return res.status(404).json({ error: 'File not found on disk' });
  res.download(file.path, file.originalName);
});

export { router as fileRouter };
