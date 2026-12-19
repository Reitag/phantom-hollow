import { MUSIC } from '@/constants/asset-keys';
import { isSoundAlive } from '@/utils/helpers';

export class AudioSystem {
  private currentAmbient: Phaser.Sound.BaseSound | null = null;
  private fadingAmbient: Phaser.Sound.BaseSound | null = null;
  private currentKey: string | null = null;

  private musicTween: Phaser.Tweens.Tween | null = null;
  private ambientTween: Phaser.Tweens.Tween | null = null;

  private fadeInTween: Phaser.Tweens.Tween | null = null;
  private fadeOutTween: Phaser.Tweens.Tween | null = null;

  constructor(private scene: Phaser.Scene) {}

  public play(key: string, config?: Phaser.Types.Sound.SoundConfig): void {
    this.scene.game.audioService.sfx.play(key, config);
  }

  public playAmbient(key: string, duration: number = 1500): void {
    if (this.currentKey === key && this.currentAmbient !== null) return;

    const volume = this.scene.game.audioService.sfxVolume;
    const previousAmbient = this.currentAmbient;
    this.currentKey = key;

    if (volume === 0) {
      this.fadeInTween?.remove();
      this.fadeOutTween?.remove();
      this.currentAmbient = null;
      this.destroySoundSafely(previousAmbient);
      this.destroySoundSafely(this.fadingAmbient);
      this.fadingAmbient = null;
      return;
    }

    if (previousAmbient && !previousAmbient.isPlaying) {
      this.fadeInTween?.remove();
      this.destroySoundSafely(previousAmbient);

      if (
        this.fadingAmbient &&
        isSoundAlive(this.fadingAmbient) &&
        this.fadingAmbient.key === key
      ) {
        const restoredAmbient = this.fadingAmbient;
        this.fadingAmbient = null;
        this.currentAmbient = restoredAmbient;

        this.fadeOutTween?.remove();
        this.fadeOutTween = null;

        const restoreProxy = { vol: restoredAmbient.volume };
        this.fadeInTween = this.scene.tweens.add({
          targets: restoreProxy,
          vol: volume,
          duration: duration,
          onUpdate: (tween) => {
            if (!isSoundAlive(restoredAmbient)) {
              tween.remove();
              return;
            }
            restoredAmbient.setVolume(restoreProxy.vol);
          },
        });
        return;
      }
    }

    if (this.fadingAmbient && this.fadingAmbient !== previousAmbient) {
      this.fadeOutTween?.remove();
      this.destroySoundSafely(this.fadingAmbient);
      this.fadingAmbient = null;
    }

    const nextAmbient = this.scene.sound.add(key, { loop: true });
    nextAmbient.volume = 0; // Explicity 0 for Browser
    this.currentAmbient = nextAmbient;

    const activateNextAmbient = () => {
      if (volume === 0 || this.currentKey !== key) {
        this.destroySoundSafely(nextAmbient);
        if (this.currentKey === key) this.currentAmbient = null;
        return;
      }

      if (!isSoundAlive(nextAmbient)) return;
      nextAmbient.play();

      this.fadeInTween?.remove();
      const nextProxy = { vol: nextAmbient.volume };
      this.fadeInTween = this.scene.tweens.add({
        targets: nextProxy,
        vol: volume,
        duration: duration,
        onUpdate: (tween) => {
          if (!isSoundAlive(nextAmbient)) {
            tween.remove();
            return;
          }
          nextAmbient.setVolume(nextProxy.vol);
        },
      });
    };

    if (previousAmbient && isSoundAlive(previousAmbient)) {
      this.fadingAmbient = previousAmbient;
      this.fadeInTween?.remove();
      this.fadeOutTween?.remove();

      const prevProxy = { vol: previousAmbient.volume };
      this.fadeOutTween = this.scene.tweens.add({
        targets: prevProxy,
        vol: 0,
        duration: duration,
        onUpdate: (tween) => {
          if (!isSoundAlive(previousAmbient)) {
            tween.remove();
            return;
          }
          previousAmbient.setVolume(prevProxy.vol);
        },
        onComplete: () => {
          if (this.fadingAmbient === previousAmbient) {
            this.fadingAmbient = null;
          }
          this.destroySoundSafely(previousAmbient);
          activateNextAmbient();
        },
      });
    } else {
      activateNextAmbient();
    }
  }

  public stopAmbient(fade: boolean = true): void {
    this.fadeInTween?.remove();
    this.fadeOutTween?.remove();

    if (this.fadingAmbient) {
      this.destroySoundSafely(this.fadingAmbient);
      this.fadingAmbient = null;
    }

    if (!this.currentAmbient) {
      this.currentKey = null;
      return;
    }

    const ambientToStop = this.currentAmbient;
    this.currentAmbient = null;
    this.currentKey = null;

    if (fade && isSoundAlive(ambientToStop)) {
      const stopProxy = { vol: ambientToStop.volume };
      this.fadeOutTween = this.scene.tweens.add({
        targets: stopProxy,
        vol: 0,
        duration: 1000,
        onUpdate: (tween) => {
          if (!isSoundAlive(ambientToStop)) {
            tween.remove();
            return;
          }
          ambientToStop.setVolume(stopProxy.vol);
        },
        onComplete: () => {
          this.destroySoundSafely(ambientToStop);
        },
      });
    } else {
      this.destroySoundSafely(ambientToStop);
    }
  }

  public playBackgroundMusic(
    key: string,
    config?: Phaser.Types.Sound.SoundConfig
  ): Phaser.Sound.BaseSound | undefined {
    this.scene.sound.getAllPlaying().forEach((sound) => {
      if (sound.isMusic) {
        this.destroySoundSafely(sound);
      }
    });

    return this.scene.game.audioService.music.play(key, config);
  }

  public stopBackgroundMusic(): void {
    this.musicTween?.remove();
    this.musicTween = null;

    this.scene.sound.getAllPlaying().forEach((sound) => {
      if (sound.isMusic) {
        this.destroySoundSafely(sound);
      }
    });
  }

  // Return instance
  public playControlled(
    key: string,
    config?: Phaser.Types.Sound.SoundConfig
  ): Phaser.Sound.BaseSound {
    return this.scene.game.audioService.sfx.play(key, config);
  }

  public playImportantSFX(key: string, durationMs: number = 3000): void {
    const targetMusicVol = this.scene.game.audioService.musicVolume;
    const targetAmbientVol = this.scene.game.audioService.sfxVolume;

    let activeTrack: Phaser.Sound.BaseSound | null = null;
    const allMusicKeys = [MUSIC.MUSIC_1, MUSIC.MUSIC_2, MUSIC.MUSIC_3, MUSIC.MUSIC_4];

    for (const musicKey of allMusicKeys) {
      const track = this.scene.sound.get(musicKey);
      if (track && track.isPlaying) {
        activeTrack = track;
        break;
      }
    }

    // --- music handle ---
    if (activeTrack && isSoundAlive(activeTrack)) {
      const musicTrack = activeTrack;

      if (this.musicTween) {
        this.musicTween.remove();
      }

      const fadeOutProxy = { vol: musicTrack.volume };
      this.musicTween = this.scene.tweens.add({
        targets: fadeOutProxy,
        vol: targetMusicVol * 0.15, // 15%
        duration: 150,
        onUpdate: (tween) => {
          if (!isSoundAlive(musicTrack)) {
            tween.remove();
            return;
          }
          musicTrack.setVolume(fadeOutProxy.vol);
        },
        onComplete: () => {
          if (!isSoundAlive(musicTrack)) return;

          const fadeInProxy = { vol: musicTrack.volume };
          this.musicTween = this.scene.tweens.add({
            targets: fadeInProxy,
            vol: targetMusicVol,
            duration: durationMs,
            onUpdate: (tween) => {
              if (!isSoundAlive(musicTrack)) {
                tween.remove();
                return;
              }
              musicTrack.setVolume(fadeInProxy.vol);
            },
          });
        },
      });
    }

    // --- ambient handle ---
    if (this.currentAmbient && isSoundAlive(this.currentAmbient)) {
      const ambientTrack = this.currentAmbient;

      if (this.ambientTween) {
        this.ambientTween.remove();
      }

      const fadeOutProxy = { vol: ambientTrack.volume };
      this.ambientTween = this.scene.tweens.add({
        targets: fadeOutProxy,
        vol: targetAmbientVol * 0.05, // 5%
        duration: 150,
        onUpdate: (tween) => {
          if (!isSoundAlive(ambientTrack) || this.currentAmbient !== ambientTrack) {
            tween.remove();
            return;
          }
          ambientTrack.setVolume(fadeOutProxy.vol);
        },
        onComplete: () => {
          if (
            isSoundAlive(ambientTrack) &&
            this.currentAmbient === ambientTrack &&
            this.currentKey
          ) {
            const fadeInProxy = { vol: ambientTrack.volume };
            this.ambientTween = this.scene.tweens.add({
              targets: fadeInProxy,
              vol: targetAmbientVol,
              duration: durationMs,
              onUpdate: (tween) => {
                if (!isSoundAlive(ambientTrack) || this.currentAmbient !== ambientTrack) {
                  tween.remove();
                  return;
                }
                ambientTrack.setVolume(fadeInProxy.vol);
              },
            });
          }
        },
      });
    }

    this.play(key);
  }

  public stopAllByKey(key: string): void {
    this.scene.sound.stopByKey(key);
  }

  public setMute(value: boolean): void {
    this.scene.sound.mute = value;
  }

  private destroySoundSafely(sound: Phaser.Sound.BaseSound | null): void {
    if (!sound) return;
    this.scene.tweens.killTweensOf(sound);
    if (isSoundAlive(sound)) {
      sound.stop();
      sound.destroy();
    }
  }
}
