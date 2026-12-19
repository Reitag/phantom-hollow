import { UI } from '@/constants/asset-keys';
import { TYPE } from '@/constants/modifier-stats';
import { DREAD_AURA_STATS } from '@/constants/object-stats';
import { MODIFIER_TOOLTIPS } from '@/constants/tooltip-params';
import { MODIFIER_ICONS } from '@/constants/ui';
import { ServiceKeys, ServiceLocator } from '@/infrastructure/service-locator';
import { UiSystem } from '@/systems/ui-system';
import { getUiCoords } from '@/utils/helpers';
import { ModifierType, Position } from '@/utils/types';

type ModifierContainerConfig = {
  icon: Phaser.GameObjects.Image;
  timerText: Phaser.GameObjects.Text | undefined;
  type: ModifierType;
  stackText: Phaser.GameObjects.Text | undefined;
  stacks: number;
  onPointerOver?: (pointer: Phaser.Input.Pointer) => void;
};

export class ModifierIconContainer {
  private modifierIcons: ModifierContainerConfig[] = [];
  private buffCoords: Position;
  private deBuffCoords: Position;

  constructor(private scene: Phaser.Scene) {
    const uiCoords = ServiceLocator.resolve(ServiceKeys.uiCoords);

    this.buffCoords = getUiCoords(uiCoords, 'buff');
    this.deBuffCoords = getUiCoords(uiCoords, 'debuff');
  }

  /*public addModifierIcon(key: string, duration: number | undefined, type: ModifierType): void {
    if (this.findModifierIcon(key)) return;

    const sameTypeIcons = this.modifierIcons.filter((m) => m.type === type);
    const index = sameTypeIcons.length;
    const posX = this.buffCoords.x + index * (MODIFIER_ICONS.SIZE + MODIFIER_ICONS.PADDING);
    const posY = type === TYPE.buff ? this.buffCoords.y : this.deBuffCoords.y;

    const icon = this.scene.add.image(posX, posY, key).setOrigin(0, 0);
    icon.setDisplaySize(MODIFIER_ICONS.SIZE, MODIFIER_ICONS.SIZE);
    icon.setInteractive();
    icon.name = key;

    let timerText: Phaser.GameObjects.Text | undefined;
    if (duration) {
      timerText = this.scene.add
        .text(
          posX + MODIFIER_ICONS.SIZE / 2,
          posY + MODIFIER_ICONS.SIZE / 2 + 16,
          `${duration / 1000}`,
          {
            font: '14px Arial',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 2,
          }
        )
        .setOrigin(0.5, 0);
    }
    const stackText = undefined;
    const stacks = 0;
    this.modifierIcons.push({ icon, timerText, type, stackText, stacks });
    this.attachTooltip({ icon, timerText, type, stackText, stacks });
  }*/

  public addModifierIcon(key: string, duration: number | undefined, type: ModifierType): void {
    const existing = this.findModifierIcon(key);
    if (existing && existing.icon.name === DREAD_AURA_STATS.KEY_NAME) return;

    if (existing) {
      existing.stacks += 1;
      if (existing.stackText) {
        existing.stackText.setText(existing.stacks.toString());
      } else {
        existing.stackText = this.scene.add
          .text(
            existing.icon.x + MODIFIER_ICONS.SIZE - 3,
            existing.icon.y + MODIFIER_ICONS.SIZE - 3,
            existing.stacks.toString(),
            { font: '14px Arial', color: '#ffffff', stroke: '#000', strokeThickness: 2 }
          )
          .setOrigin(1, 1);
      }
      return;
    }

    const sameTypeIcons = this.modifierIcons.filter((m) => m.type === type);
    const index = sameTypeIcons.length;
    const posX = this.buffCoords.x + index * (MODIFIER_ICONS.SIZE + MODIFIER_ICONS.PADDING);
    const posY = type === TYPE.buff ? this.buffCoords.y : this.deBuffCoords.y;

    const icon = this.scene.add.image(posX, posY, key).setOrigin(0, 0);
    icon.setDisplaySize(MODIFIER_ICONS.SIZE, MODIFIER_ICONS.SIZE);
    icon.setInteractive();
    icon.name = key;

    let timerText: Phaser.GameObjects.Text | undefined;
    if (duration) {
      timerText = this.scene.add
        .text(
          posX + MODIFIER_ICONS.SIZE / 2,
          posY + MODIFIER_ICONS.SIZE / 2 + 16,
          `${duration / 1000}`,
          {
            font: '14px Arial',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 2,
          }
        )
        .setOrigin(0.5, 0);
    }

    const entry: ModifierContainerConfig = {
      icon,
      timerText,
      type,
      stackText: undefined,
      stacks: 1,
    };

    this.modifierIcons.push(entry);
    this.attachTooltip(entry);
  }

  public startCountdown(key: string, duration: number | undefined): void {
    const entry = this.modifierIcons.find((e) => e.icon.name === key);
    if (!entry || !entry.timerText) return;

    const { timerText } = entry;

    if (duration) {
      const tick = this.scene.time.addEvent({
        delay: 1000,
        repeat: Math.floor(duration / 1000) - 1,
        callback: () => {
          if (!timerText || !timerText.active) {
            tick.remove();
            timerText?.destroy();
            return;
          }

          if (!timerText) tick.destroy();
          const current = parseInt(timerText.text);
          timerText?.setText(`${Math.max(0, current - 1)}`);
        },
      });
    }
  }

  public removeModifierIcon(key: string): void {
    const entry = this.findModifierIcon(key);
    if (!entry) return;

    this.detachTooltip(entry);

    entry.icon.destroy();
    entry.timerText?.destroy();
    entry.stackText?.destroy();
    this.modifierIcons = this.modifierIcons.filter((elem) => elem.icon.name !== key);

    this.updateUI(entry.type);
  }

  public removeAllModifierIcons(): void {
    const toRemove = this.modifierIcons
      .filter(
        (e) =>
          e.icon.name !== UI.CONCENTRATION_BUFF &&
          e.icon.name !== UI.HASTE_BUFF &&
          e.icon.name !== UI.FROST_SKIN_BUFF
      )
      .map((e) => e.icon.name);

    toRemove.forEach((key) => this.removeModifierIcon(key));
  }

  public findModifierIcon(key: string): ModifierContainerConfig | undefined {
    return this.modifierIcons.find((elem) => elem.icon.name === key);
  }

  private attachTooltip(entry: ModifierContainerConfig): void {
    const ui = ServiceLocator.resolve(ServiceKeys.ui);

    const onPointerOver = this.onIconPointerOver(entry.icon, ui);

    entry.onPointerOver = onPointerOver;
    entry.icon.on('pointerover', onPointerOver);
    entry.icon.on('pointerout', ui.hideTooltip, ui);
  }

  private detachTooltip(entry: ModifierContainerConfig): void {
    const ui = ServiceLocator.resolve(ServiceKeys.ui);
    ui.hideTooltip();

    if (entry.onPointerOver) {
      entry.icon.off('pointerover', entry.onPointerOver);
    }

    entry.icon.off('pointerout', ui.hideTooltip, ui);
    entry.icon.removeAllListeners();
    entry.icon.disableInteractive();
  }

  private updateUI(type: ModifierType): void {
    const iconsOfType = this.modifierIcons.filter((m) => m.type === type);

    iconsOfType.forEach((m, index) => {
      const posX = this.buffCoords.x + index * (MODIFIER_ICONS.SIZE + MODIFIER_ICONS.PADDING);
      const posY = type === TYPE.buff ? this.buffCoords.y : this.deBuffCoords.y;

      m.icon.x = posX;
      m.icon.y = posY;

      if (m.timerText) {
        m.timerText.x = posX + MODIFIER_ICONS.SIZE / 2;
        m.timerText.y = posY + MODIFIER_ICONS.SIZE / 2 + 16;
      }

      if (m.stackText) {
        m.stackText.x = posX + MODIFIER_ICONS.SIZE - 3;
        m.stackText.y = posY + MODIFIER_ICONS.SIZE - 3;
      }
    });
  }

  private onIconPointerOver(
    icon: Phaser.GameObjects.Image,
    ui: UiSystem
  ): (pointer: Phaser.Input.Pointer) => void {
    return () => {
      const keyItem = icon.name;
      const tooltipArray = Object.values(MODIFIER_TOOLTIPS).map(
        ({ id, title, prop_1, prop_2, prop_3, prop_4 }) => ({
          id,
          title,
          prop_1,
          prop_2,
          prop_3,
          prop_4,
        })
      );

      const info = tooltipArray.find((tooltip) => keyItem === tooltip.id);
      if (!info) return;
      ui.showVerticalTooltip(
        {
          x: icon.x,
          y: icon.y + 120,
          width: 300,
          fillColor: 0x000000,
        },
        info
      );
    };
  }
}
