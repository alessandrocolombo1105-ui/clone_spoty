const { Router } = require('express');
const authenticate = require('../middleware/auth');
const uploadMp3 = require('../middleware/upload');
const songs = require('../controllers/songs.controller');

const router = Router();

// Lo stream accetta anche ?token= perché <audio src> non può mandare l'header Authorization
router.get('/:id/stream', authenticate({ allowQueryToken: true }), songs.streamSong);

router.use(authenticate());
router.get('/', songs.listSongs);
router.get('/:id', songs.getSong);
router.post('/', uploadMp3, songs.uploadSong);
router.delete('/:id', songs.deleteSong);
router.put('/:id/like', songs.likeSong);
router.delete('/:id/like', songs.unlikeSong);

module.exports = router;
