import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

let player: ReturnType<typeof createAudioPlayer> | null = null;
export async function playFeedback(enabled: boolean): Promise<void> {
  if (!enabled) return;
  try {
    if (!player) {
      await setAudioModeAsync({ playsInSilentMode: false });
      player = createAudioPlayer(require('../assets/sounds/tap.wav'));
      player.volume = 0.25;
    }
    await player.seekTo(0);
    player.play();
  } catch (error) {
    // Feedback cannot undo a successfully persisted log.
    console.warn('Tally sound feedback unavailable:', error);
  }
}
