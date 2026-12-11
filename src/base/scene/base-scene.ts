import { Dialog } from '@/components/ui/dialog/dialog';
import { AUDIO, BACKGROUNDS, MISC, UI } from '@/constants/asset-keys';
import { BUTTON_HOVERS } from '@/constants/button-hovers';
import { Z_POSITION } from '@/constants/z-position';

export abstract class BaseScene extends Phaser.Scene {
  protected buttons: Phaser.GameObjects.Image[] = [];
  protected hoverEffect: Phaser.GameObjects.Graphics | null = null;
  protected gameTitle: Phaser.GameObjects.Image | null = null;
  protected backgroundArt: Phaser.GameObjects.Image | null = null;
  protected gameVersion: Phaser.GameObjects.Text | null = null;
  protected activeDialog: Dialog | null = null;

  constructor(key: string) {
    super(key);
  }

  public init(): void {
    // Cursor
    if (this.textures && this.textures.exists(UI.CURSOR)) {
      const base64Cursor = this.textures.getBase64(UI.CURSOR);
      this.input.setDefaultCursor(`url(${base64Cursor}), default`);
    }

    this.events.once('shutdown', () => {
      this.cleanup();
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public create(...args: any[]): void {
    const { key } = this.scene;

    const hideTitle = [
      'LevelOneScene',
      'IntroScene',
      'OptionsScene',
      'CreditsScene',
      'EndScoreScene',
    ];
    const hideArt = ['LevelOneScene', 'IntroScene', 'UiScene', 'PauseScene'];
    const hideVersion = ['LevelOneScene', 'IntroScene', 'UiScene', 'PauseScene', 'EndScoreScene'];

    if (!hideTitle.includes(key)) this.createGameTitle();
    if (!hideArt.includes(key)) this.createBackgroundArt();
    if (!hideVersion.includes(key)) this.createVersion();
  }

  // Title
  protected createGameTitle(): void {
    const x = this.scale.width / 2;
    const y = 150;

    this.gameTitle = this.add
      .image(x, y, MISC.GAME_TITLE)
      .setOrigin(0.5)
      .setDepth(Z_POSITION.GAME_TITLE);
  }

  // Background art
  protected createBackgroundArt(): void {
    this.backgroundArt = this.add
      .image(this.scale.width / 2, this.scale.height / 2, BACKGROUNDS.MAIN_SCENE_BG)
      .setOrigin(0.5)
      .setDepth(-1);
  }

  // Version
  protected createVersion(): void {
    const footerY = this.scale.height - 28;

    this.gameVersion = this.add
      .text(28, footerY, `v${this.game.config.gameVersion}`, {
        fontFamily: 'Volkhov',
        fontSize: '13px',
        color: '#101010',
      })
      .setOrigin(0, 1);
  }

  protected get menuX(): number {
    return this.scale.width / 2;
  }

  protected get menuStartY(): number {
    return 400;
  }

  protected get menuGap(): number {
    return 20;
  }

  protected get buttonHeight(): number {
    return 23;
  }

  protected get backY(): number {
    return 540;
  }

  protected createButton(x: number, y: number, config: { key: string; action: () => void }) {
    const button = this.add.image(x, y, config.key).setOrigin(0.5).setInteractive();

    const handlers = {
      over: () => this.drawHover(button, BUTTON_HOVERS.POINTEROVER),
      down: () => {
        this.drawHover(button, BUTTON_HOVERS.POINTERDOWN);
        // Used this fallback solution because ServiceLocator is only available in the core game scene,
        this.game.audioService.sfx.play(AUDIO.DEFAULT_CLICK);
      },
      out: () => this.removeHoverEffect(),
      up: () => {
        this.removeHoverEffect();
        config.action();
      },
    };

    button.setData('hoverHandlers', handlers);

    button.on('pointerover', handlers.over);
    button.on('pointerdown', handlers.down);
    button.on('pointerout', handlers.out);
    button.on('pointerup', handlers.up);

    return button;
  }

  protected removeButtonListeners(button: Phaser.GameObjects.Image): void {
    const handlers = button.getData('hoverHandlers');
    if (!handlers) return;

    button.off('pointerover', handlers.over);
    button.off('pointerdown', handlers.down);
    button.off('pointerout', handlers.out);
    button.off('pointerup', handlers.up);
  }

  private drawHover(button: Phaser.GameObjects.Image, style: { COLOR: number; ALPHA: number }) {
    this.removeHoverEffect();

    const topLeft = button.getTopLeft();

    this.hoverEffect = this.add.graphics();
    this.hoverEffect.fillStyle(style.COLOR, style.ALPHA);
    this.hoverEffect.fillRoundedRect(
      topLeft.x,
      topLeft.y,
      button.displayWidth,
      button.displayHeight,
      4
    );
  }

  protected removeHoverEffect(): void {
    if (this.hoverEffect) {
      this.hoverEffect.destroy();
      this.hoverEffect = null;
    }
  }

  protected openConfirmDialog(text: string, onConfirm: () => void, onCancel?: () => void): void {
    if (this.activeDialog) return;

    this.removeHoverEffect();
    this.buttons.forEach((button) => button.disableInteractive());

    const dialog = new Dialog(this);
    this.activeDialog = dialog;
    dialog.setWarningDialog(text);

    const cleanupListeners = () => {
      dialog.off('confirm', handleConfirm);
      dialog.off('cancel', handleCancel);
      this.activeDialog = null;
    };

    const handleConfirm = () => {
      cleanupListeners();
      this.buttons.forEach((button) => button.setInteractive());
      onConfirm();
    };

    const handleCancel = () => {
      cleanupListeners();
      this.buttons.forEach((button) => button.setInteractive());
      onCancel?.();
    };

    dialog.on('confirm', handleConfirm);
    dialog.on('cancel', handleCancel);
  }

  protected createSoftParchmentGlow(x: number, y: number, w: number, h: number): void {
    const key = 'soft_glow';
    if (!this.textures.exists(key)) {
      const canvas = this.textures.createCanvas(key, w, h);
      if (canvas) {
        const ctx = canvas.getContext();
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(1, h / w);

        const radius = w / 2;
        const grad = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
        grad.addColorStop(0, 'rgba(212, 193, 156, 0.58)');
        grad.addColorStop(0.65, 'rgba(212, 193, 156, 0.32)');
        grad.addColorStop(1, 'rgba(212, 193, 156, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(-radius, -radius, w, w);
        ctx.restore();
        canvas.refresh();
      }
    }
    this.add.image(x, y, key);
  }

  protected cleanup(): void {
    this.buttons.forEach((button) => {
      this.removeButtonListeners(button);
      button.destroy();
    });
    this.buttons = [];

    if (this.textures.exists('soft_glow')) {
      this.textures.remove('soft_glow');
    }

    this.time.removeAllEvents();

    this.gameTitle?.destroy();
    this.gameTitle = null;
    this.backgroundArt?.destroy();
    this.backgroundArt = null;
    this.gameVersion?.destroy();
    this.gameVersion = null;
    this.activeDialog?.destroy();
    this.activeDialog = null;

    this.removeHoverEffect();
  }
}
