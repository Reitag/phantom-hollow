import { Character } from '@/base/objects/character';
import { Spell, SpellConfig } from '@/base/objects/spell';
import { SPELL_ANIMATION_KEYS, SPELLS_ANIMATION } from '@/constants/animation-keys';
import { AUDIO } from '@/constants/asset-keys';
import { BLINK_STATS } from '@/constants/object-stats';
import { CollisionService } from '@/infrastructure/collision-service';
import { ServiceKeys, ServiceLocator } from '@/infrastructure/service-locator';
import { playAnimation } from '@/utils/helpers';

export class Blink extends Spell {
  private collisions: CollisionService;
  private blinkTimer: Phaser.Time.TimerEvent | null = null;

  constructor({ scene, position, keyName, frame, caster, direction }: SpellConfig) {
    super({ scene, position, keyName, frame, caster, direction });
    this.collisions = ServiceLocator.resolve(ServiceKeys.collision);

    this.audioKeys = {
      launch: undefined,
      impact: undefined,
      critImpact: undefined,
      action: AUDIO.BLINK_ACTION,
    };

    this.animations = {
      [SPELL_ANIMATION_KEYS.MAIN]: SPELLS_ANIMATION.BLINK.MAIN,
    };
  }

  public cast(): void {
    this.clearBlinkTimer();

    if (this.direction) {
      const animKey = this.resolveAnimation(SPELL_ANIMATION_KEYS.MAIN);
      playAnimation(this, animKey);

      this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        this.destroy();
      });

      this.caster.disableBody(undefined, true);

      this.playActionSound({
        rate: 0.47,
      });

      this.blinkTimer = this.scene.time.delayedCall(BLINK_STATS.DELAY, () => {
        this.blinkTimer = null;

        this.teleportTo(BLINK_STATS.DISTANCE, this.direction as number);
        this.caster.enableBody(undefined, undefined, undefined, undefined, true);
      });
    }
  }

  public clearBlinkTimer(): void {
    if (this.blinkTimer) {
      this.blinkTimer.remove(false);
      this.blinkTimer = null;
    }
  }

  public applyEffect(target: Character): void {}

  public override destroy(fromScene?: boolean): void {
    this.clearBlinkTimer();
    super.destroy(fromScene);
  }

  private teleportTo(distance: number, direction: number): void {
    const step = 5;

    let targetX = this.caster.x + distance * direction;
    let backoff = 0;

    //while (targetX !== this.caster.x) {
    while (backoff < distance) {
      if (this.collisions.isCollidingWithTile(targetX, this.caster.y)) {
        backoff += step;
        targetX = this.caster.x + (distance - backoff) * direction;
      } else {
        this.caster.x = targetX;
        return;
      }
    }
  }
}
