const { Router } = require('express');
const authenticate = require('../middleware/auth');
const playlists = require('../controllers/playlists.controller');

const router = Router();

router.use(authenticate());
router.get('/', playlists.listPlaylists);
router.post('/', playlists.createPlaylist);
router.get('/:id', playlists.getPlaylist);
router.patch('/:id', playlists.updatePlaylist);
router.delete('/:id', playlists.deletePlaylist);
router.post('/:id/songs', playlists.addSong);
router.delete('/:id/songs/:songId', playlists.removeSong);

module.exports = router;
