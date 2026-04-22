const express = require('express');
const router = express.Router();
const multer = require('multer');
const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

// This ensures the file is saved temporarily on your Mac
const upload = multer({ dest: 'uploads/' });

router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ msg: "No file provided" });
        }

        // 1. Prepare to relay to Python
        const pythonForm = new FormData();
        pythonForm.append('file', fs.createReadStream(req.file.path), req.file.originalname);

        // 2. Talk to Python (Port 8000)
        const pythonResponse = await axios.post('http://localhost:8000/analyze', pythonForm, {
            headers: {
                ...pythonForm.getHeaders(),
            },
        });

        // 3. Delete the file from your 'uploads' folder to keep your Mac clean
        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        // 4. Send the data back to React
        res.json(pythonResponse.data);

    } catch (err) {
        console.error("Relay Error:", err.message);
        
        // Clean up file if it exists even on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({ 
            msg: "Intelligence engine communication failed", 
            error: err.message 
        });
    }
});

module.exports = router;