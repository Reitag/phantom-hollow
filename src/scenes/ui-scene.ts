import { UiSystem } from '@/systems/ui-system';
import { UI } from '@/constants/asset-keys';
import { createUiTilemap } from '@/tilemap/tilemap-ui';
import { Tilemap } from '@/components/map/tilemap';
import { ServiceKeys, ServiceLocator } from '@/infrastructure/service-locator';
import { getUiCoords } from '@/utils/helpers';
import { BaseScene } from '@/base/scene/base-scene';
import { SaveService } from '@/infrastructure/save-service';
import { QuestLog } from '@/components/ui/boards/quest-log';
import { QUEST_IDS } from '@/constants/quest-ids';
import { START_TUTORIAL_AND_FIRST_MISSION_DELAY } from '@/constants/ui';

const TUTORIAL_BLOCKS = [
  {
    lines: [
      { keys: 'A / D', desc: 'to move left and right' },
      { keys: 'W / Space', desc: 'to jump' },
      { keys: 'S', desc: 'to duck' },
    ],
    appearDelay: 3000,
    holdDuration: 15000,
    fadeDuration: 8000,
  },
  {
    lines: [
      { keys: 'Q', desc: 'to interact with objects' },
      { keys: 'E  R  F  C', desc: 'to cast spells' },
      { keys: '1  2  3  4', desc: 'to use inventory slots' },
      { keys: 'Hold Left Shift', desc: 'to swap, drag or remove items' },
    ],
    appearDelay: 18000,
    holdDuration: 15000,
    fadeDuration: 8000,
  },
];

export class UiScene extends BaseScene {
  private ui!: UiSystem;
  private uiTilemapCoords!: Tilemap;
  private startMissionBtn: Phaser.GameObjects.Image | null = null;
  private overlayGraphics: Phaser.GameObjects.Graphics | null = null;
  private tutorialContainers: Phaser.GameObjects.Container[] = [];

  constructor() {
    super('UiScene');
  }

  public create(): void {
    this.createCoordLayer();
    this.registerUiObjects();

    this.ui = new UiSystem(this);

    // Miscs
    this.createMiscIcons();
  }

  public getUI(): UiSystem {
    return this.ui;
  }

  private createCoordLayer(): void {
    this.uiTilemapCoords = createUiTilemap(this);
  }

  private registerUiObjects(): void {
    const coordLayer = this.uiTilemapCoords.getObjectLayer('coord-layer');
    if (!coordLayer) throw new Error('No coord layer');

    ServiceLocator.register(ServiceKeys.uiCoords, coordLayer.objects);
  }

  private createMiscIcons(): void {
    const uiCoords = ServiceLocator.resolve(ServiceKeys.uiCoords);

    const coinCoord = getUiCoords(uiCoords, 'coin-icon');
    this.add.image(coinCoord.x, coinCoord.y, UI.COIN_UI).setOrigin(0, 0);

    // Start mission Button
    if (!SaveService.hasSave()) {
      this.time.delayedCall(START_TUTORIAL_AND_FIRST_MISSION_DELAY, () => {
        this.startAmbientTutorial(() => {
          ServiceLocator.resolve(ServiceKeys.panel).controlBar.triggerQuestNotification();
        });
      });
    } else {
      if (SaveService.getQuestState(QUEST_IDS.MAIN_QUEST) === 'pending') {
        SaveService.setQuestState(QUEST_IDS.MAIN_QUEST, 'waiting');
      }
    }
  }

  private startAmbientTutorial(onComplete: () => void): void {
    const x = 50;
    const baseY = this.cameras.main.height * 0.38;
    const lineHeight = 24;
    const blockGap = 22;

    let currentY = baseY;
    let completedBlocks = 0;

    TUTORIAL_BLOCKS.forEach((block) => {
      const blockY = currentY;
      currentY += block.lines.length * lineHeight + blockGap;

      this.time.delayedCall(block.appearDelay, () => {
        const container = this.add.container(x, blockY).setAlpha(0);
        this.tutorialContainers.push(container);

        block.lines.forEach((line, idx) => {
          const rowY = idx * lineHeight;

          const keyText = this.add
            .text(0, rowY, line.keys, {
              fontFamily: 'Arial',
              fontSize: '14px',
              color: '#ffd700',
              stroke: '#000000',
              strokeThickness: 3,
              shadow: { offsetX: 1, offsetY: 1, color: '#000000', blur: 3, fill: true },
            })
            .setOrigin(0, 0);

          const descText = this.add
            .text(keyText.width, rowY, `  ${line.desc}`, {
              fontFamily: 'Arial',
              fontSize: '14px',
              color: '#ffffff',
              stroke: '#000000',
              strokeThickness: 3,
              shadow: { offsetX: 1, offsetY: 1, color: '#000000', blur: 3, fill: true },
            })
            .setOrigin(0, 0);

          container.add([keyText, descText]);
        });

        this.tweens.add({
          targets: container,
          alpha: 1,
          duration: 1200,
          ease: 'Sine.easeOut',
          onComplete: () => {
            this.time.delayedCall(block.holdDuration, () => {
              if (!container.scene) return;

              this.tweens.add({
                targets: container,
                alpha: 0,
                duration: block.fadeDuration,
                ease: 'Sine.easeIn',
                onComplete: () => {
                  container.destroy();
                  this.tutorialContainers = this.tutorialContainers.filter((c) => c !== container);

                  completedBlocks++;
                  if (completedBlocks === TUTORIAL_BLOCKS.length) {
                    this.time.delayedCall(1000, onComplete);
                  }
                },
              });
            });
          },
        });
      });
    });
  }

  // Cut
  private startMission(): void {
    const x = this.cameras.main.width / 2;
    const y = this.cameras.main.height * 0.88;

    this.startMissionBtn = this.add
      .image(x, y, UI.INFO_BUTTON)
      .setInteractive()
      .setOrigin(0.5, 0.5);
    this.startMissionBtn.on('pointerup', this.handleStartMissionBtn, this);

    // Start mission overlay
    this.overlayGraphics = this.add.graphics();

    this.overlayGraphics.fillStyle(0xffd700, 1);
    this.overlayGraphics.fillRoundedRect(
      x - 18,
      y - 18,
      this.startMissionBtn.width,
      this.startMissionBtn.height,
      3
    );

    this.overlayGraphics.setAlpha(0);

    this.tweens.add({
      targets: this.overlayGraphics,
      alpha: 0.8,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private detachStartMissionBtn(): void {
    this.startMissionBtn?.off('pointerup', this.handleStartMissionBtn, this);
    this.startMissionBtn?.destroy();
    this.startMissionBtn = null;
  }

  private handleStartMissionBtn(): void {
    if (this.overlayGraphics) {
      this.tweens.killTweensOf(this.overlayGraphics);
      this.overlayGraphics.destroy();
      this.overlayGraphics = null;
    }
    this.detachStartMissionBtn();
    ServiceLocator.resolve(ServiceKeys.ui).getBoard<QuestLog>('quest-log').toggleQuestLog();

    // Set waiting status for main quest
    SaveService.setQuestState(QUEST_IDS.MAIN_QUEST, 'waiting');
  }
  // Cut

  protected override cleanup(): void {
    /*this.detachStartMissionBtn();*/
    this.ui?.closeActiveDialog();

    if (this.overlayGraphics) {
      this.tweens.killTweensOf(this.overlayGraphics);
      this.overlayGraphics.destroy();
      this.overlayGraphics = null;
    }

    this.tutorialContainers.forEach((container) => {
      this.tweens.killTweensOf(container);
      container.destroy();
    });
    this.tutorialContainers = [];

    super.cleanup();
  }
}
