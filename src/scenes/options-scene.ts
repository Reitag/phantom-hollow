import { BaseScene } from '@/base/scene/base-scene';
import { UI } from '@/constants/asset-keys';
import { SaveService } from '@/infrastructure/save-service';
import { SettingsService } from '@/infrastructure/settings-service';
import { MainMenuScene } from './main-menu';

export class OptionsScene extends BaseScene {
  private parentScene: MainMenuScene | null = null;
  private showDeleteBtn: boolean = true;
  private fromPause: boolean = false;

  private musicVolumeText: Phaser.GameObjects.Text | null = null;
  private sfxVolumeText: Phaser.GameObjects.Text | null = null;
  private fullscreenToggleBtn: Phaser.GameObjects.Image | null = null;
  private resetSettingsBtn: Phaser.GameObjects.Image | null = null;

  private currentMusicVolume: number = 40;
  private currentSFXVolume: number = 80;
  private currentFullscreen: boolean = false;

  private isResetting: boolean = false;

  private onEnterFullscreen?: () => void;
  private onLeaveFullscreen?: () => void;

  constructor() {
    super('OptionsScene');
  }

  public init(data?: { showDeleteBtn?: boolean; fromPause?: boolean }): void {
    super.init();
    this.showDeleteBtn = data?.showDeleteBtn ?? true;
    this.fromPause = data?.fromPause ?? false;

    if (data && data.showDeleteBtn !== undefined) {
      this.showDeleteBtn = data.showDeleteBtn;
    }

    if (data && data.fromPause !== undefined) {
      this.fromPause = data.fromPause;
    }
  }

  public create(): void {
    super.create();

    const { width, height } = this.scale;

    if (this.fromPause) {
      this.backgroundArt?.destroy();
      this.backgroundArt = null;
      this.gameVersion?.destroy();
      this.gameVersion = null;

      this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0);
    }

    this.parentScene = this.scene.get('MainMenuScene') as MainMenuScene;

    this.scene.bringToTop();

    const centerX = this.menuX;
    const startY = this.menuStartY - 210;
    // Works from Main Menu
    if (this.showDeleteBtn) this.createSoftParchmentGlow(centerX, 285, 740, 520);

    this.createAudioControls(centerX, startY);
    this.createDisplayControls(centerX, startY + 170);

    // Reset settings
    const resetBtnY = startY + 275;
    this.resetSettingsBtn = this.createButton(centerX, resetBtnY, {
      key: UI.MISC_UI_RESET_SETTINGS_BTN,
      action: () => {
        this.resetToDefaults();
      },
    });
    this.buttons.push(this.resetSettingsBtn);

    this.updateResetButtonState();

    if (this.showDeleteBtn && SaveService.hasSave()) {
      const deleteBtn = this.createButton(centerX + 205, this.backY, {
        key: UI.MISC_UI_DLT_SAVE_DATA_BTN,
        action: () => {
          this.openConfirmDialog(
            'Are you sure you want to delete progress?',
            () => {
              SaveService.clear(true);
              this.removeButtonListeners(deleteBtn);
              deleteBtn.destroy();
              this.buttons = this.buttons.filter((btn) => btn !== deleteBtn);
              this.updateResetButtonState();
            },
            () => {
              this.updateResetButtonState();
            }
          );
        },
      });

      this.buttons.push(deleteBtn);
    }

    const backBtn = this.createButton(centerX, this.backY, {
      key: UI.MISC_UI_BACK_BTN,
      action: () => {
        this.closeOptions();
      },
    });

    this.buttons.push(backBtn);
  }

  private createAudioControls(x: number, y: number): void {
    this.currentMusicVolume = Math.round(this.game.audioService.musicVolume * 100);
    this.currentSFXVolume = Math.round(this.game.audioService.sfxVolume * 100);

    const color = this.fromPause ? '#ffffff' : '#030303';

    // Music
    this.add
      .text(x, y, 'Music Volume', {
        fontFamily: 'Volkhov',
        fontSize: '16px',
        color: color,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const minusMusicBtn = this.createButton(x - 60, y + 35, {
      key: UI.MISC_UI_MINUS_BTN,
      action: () => {
        updateMusicVolume(this.currentMusicVolume - 10);
      },
    });
    this.buttons.push(minusMusicBtn);

    this.musicVolumeText = this.add
      .text(x, y + 35, `${this.currentMusicVolume}%`, {
        fontFamily: 'Volkhov',
        fontSize: '16px',
        color: color,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const plusMusicBtn = this.createButton(x + 60, y + 35, {
      key: UI.MISC_UI_PLUS_BTN,
      action: () => {
        updateMusicVolume(this.currentMusicVolume + 10);
      },
    });
    this.buttons.push(plusMusicBtn);

    const updateMusicVolume = (newPercent: number): void => {
      this.currentMusicVolume = Phaser.Math.Clamp(newPercent, 0, 100);
      this.musicVolumeText?.setText(`${this.currentMusicVolume}%`);

      const volume = this.currentMusicVolume / 100;
      this.game.audioService.music.setVolume(volume);
      this.updateResetButtonState();
    };

    // SFX
    this.add
      .text(x, y + 90, 'SFX Volume', {
        fontFamily: 'Volkhov',
        fontSize: '16px',
        color: color,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const minusSfxBtn = this.createButton(x - 60, y + 125, {
      key: UI.MISC_UI_MINUS_BTN,
      action: () => {
        updateSFXVolume(this.currentSFXVolume - 10);
      },
    });
    this.buttons.push(minusSfxBtn);

    this.sfxVolumeText = this.add
      .text(x, y + 125, `${this.currentSFXVolume}%`, {
        fontFamily: 'Volkhov',
        fontSize: '16px',
        color: color,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const plusSfxBtn = this.createButton(x + 60, y + 125, {
      key: UI.MISC_UI_PLUS_BTN,
      action: () => {
        updateSFXVolume(this.currentSFXVolume + 10);
      },
    });
    this.buttons.push(plusSfxBtn);

    const updateSFXVolume = (newPercent: number): void => {
      this.currentSFXVolume = Phaser.Math.Clamp(newPercent, 0, 100);
      this.sfxVolumeText?.setText(`${this.currentSFXVolume}%`);

      const volume = this.currentSFXVolume / 100;
      this.game.audioService.sfx.setVolume(volume);
      this.updateResetButtonState();
    };
  }

  private createDisplayControls(x: number, y: number): void {
    const color = this.fromPause ? '#ffffff' : '#030303';

    this.add
      .text(x, y, 'Fullscreen', {
        fontFamily: 'Volkhov',
        fontSize: '16px',
        color: color,
        align: 'center',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const isElectron = Boolean(window.electronAPI);
    this.currentFullscreen = isElectron ? SettingsService.data.fullscreen : this.scale.isFullscreen;

    this.fullscreenToggleBtn = this.createButton(x, y + 35, {
      key: this.currentFullscreen ? UI.MISC_ON_BTN : UI.MISC_OFF_BTN,
      action: () => {
        if (window.electronAPI) {
          this.currentFullscreen = !this.currentFullscreen;
          window.electronAPI.setFullscreen(this.currentFullscreen);
          SettingsService.patch({ fullscreen: this.currentFullscreen });
          this.fullscreenToggleBtn?.setTexture(
            this.currentFullscreen ? UI.MISC_ON_BTN : UI.MISC_OFF_BTN
          );
          this.updateResetButtonState();
        } else {
          if (this.scale.isFullscreen) {
            this.scale.stopFullscreen();
            SettingsService.patch({ fullscreen: false });
          } else {
            this.scale.startFullscreen();
            SettingsService.patch({ fullscreen: true });
          }
          this.updateResetButtonState();
        }
      },
    });
    this.buttons.push(this.fullscreenToggleBtn);

    if (window.electronAPI) {
      window.electronAPI.getFullscreen().then((realState) => {
        this.currentFullscreen = realState;
        if (this.fullscreenToggleBtn?.active) {
          this.fullscreenToggleBtn.setTexture(realState ? UI.MISC_ON_BTN : UI.MISC_OFF_BTN);
        }
      });
    } else {
      this.onEnterFullscreen = () => {
        this.fullscreenToggleBtn?.setTexture(UI.MISC_ON_BTN);
        if (!this.isResetting) {
          SettingsService.patch({ fullscreen: true });
          this.updateResetButtonState();
        }
      };

      this.onLeaveFullscreen = () => {
        this.fullscreenToggleBtn?.setTexture(UI.MISC_OFF_BTN);
        if (!this.isResetting) {
          SettingsService.patch({ fullscreen: false });
          this.updateResetButtonState();
        }
        this.isResetting = false;
      };

      this.scale.on('enterfullscreen', this.onEnterFullscreen);
      this.scale.on('leavefullscreen', this.onLeaveFullscreen);
    }
  }

  private resetToDefaults(): void {
    if (!window.electronAPI && this.scale.isFullscreen) {
      this.isResetting = true;
    }

    const defaults = SettingsService.getDefaults();

    this.currentMusicVolume = Math.round(defaults.musicVolume * 100);
    this.currentSFXVolume = Math.round(defaults.sfxVolume * 100);

    this.game.audioService.music.setVolume(defaults.musicVolume);
    this.game.audioService.sfx.setVolume(defaults.sfxVolume);
    this.musicVolumeText?.setText(`${this.currentMusicVolume}%`);
    this.sfxVolumeText?.setText(`${this.currentSFXVolume}%`);

    this.currentFullscreen = defaults.fullscreen;
    if (window.electronAPI) {
      window.electronAPI.setFullscreen(defaults.fullscreen);
    } else if (defaults.fullscreen && !this.scale.isFullscreen) {
      this.scale.startFullscreen();
    } else if (!defaults.fullscreen && this.scale.isFullscreen) {
      this.scale.stopFullscreen();
    }
    this.fullscreenToggleBtn?.setTexture(defaults.fullscreen ? UI.MISC_ON_BTN : UI.MISC_OFF_BTN);

    SettingsService.reset();

    this.removeHoverEffect();
    this.updateResetButtonState();
  }

  private updateResetButtonState(): void {
    if (!this.resetSettingsBtn || !this.resetSettingsBtn.active) return;

    if (!SettingsService.hasSavedSettings()) {
      this.resetSettingsBtn.setTexture(UI.MISC_UI_RESET_SETTINGS_DIS_BTN);
      this.resetSettingsBtn.disableInteractive();
    } else {
      this.resetSettingsBtn.setTexture(UI.MISC_UI_RESET_SETTINGS_BTN);
      this.resetSettingsBtn.setInteractive();
    }
  }
  private closeOptions(): void {
    if (this.fromPause) {
      this.scene.wake('PauseScene');
    } else {
      this.scene.wake('MainMenuScene');
      this.parentScene?.refreshMenu();
    }
    this.scene.stop();
  }
  protected override cleanup(): void {
    if (this.onEnterFullscreen) {
      this.scale.off('enterfullscreen', this.onEnterFullscreen);
      this.onEnterFullscreen = undefined;
    }
    if (this.onLeaveFullscreen) {
      this.scale.off('leavefullscreen', this.onLeaveFullscreen);
      this.onLeaveFullscreen = undefined;
    }

    this.musicVolumeText?.destroy();
    this.musicVolumeText = null;

    this.sfxVolumeText?.destroy();
    this.sfxVolumeText = null;

    // The buttons are already destroyed in base scene
    this.fullscreenToggleBtn = null;
    this.resetSettingsBtn = null;
    this.parentScene = null;

    super.cleanup();
  }
}
