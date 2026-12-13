import { CharacterState } from '@/base/states/character-state';
import { Character } from '@/base/objects/character';
import { ENEMY_STATES, SHARED_STATES } from '@/constants/state-keys';
import { CHARACTER_ANIMATION_KEYS } from '@/constants/animation-keys';

export class Casting extends CharacterState {
  private castTimer: Phaser.Time.TimerEvent | null = null;
  private castSpell!: () => void | undefined;
  private duration: number | undefined;

  constructor(character: Character) {
    super(ENEMY_STATES.CASTING, character);
  }

  public onEnter(...args: unknown[]): void {
    const castSpell = args.find((elem): elem is () => void => typeof elem === 'function');
    if (castSpell) this.castSpell = castSpell;

    const duration = args.find((elem): elem is number => typeof elem === 'number');
    if (!duration) throw new Error('Duration must be a number');
    this.duration = duration;

    this.setToZeroVelocityX();
    this.characterSpeed?.setMovementLock(true);

    this.startCast();
  }

  public onUpdate(): void {}

  public onExit(): void {
    this.castTimer?.remove();
    this.castTimer = null;
    this.characterSpeed?.setMovementLock(false);
  }

  private startCast(): void {
    const animStartCast = this.character.resolveAnimation(CHARACTER_ANIMATION_KEYS.CAST.CAST_START);
    const animMainCast = this.character.resolveAnimation(CHARACTER_ANIMATION_KEYS.CAST.CAST_MAIN);
    const animEndCast = this.character.resolveAnimation(CHARACTER_ANIMATION_KEYS.CAST.CAST_END);

    this.playAnimation(animStartCast, true);

    this.character.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + animStartCast, () => {
      this.playAnimation(animMainCast, true);
    });

    this.castTimer = this.character.scene.time.delayedCall(this.duration ?? 100, () => {
      this.castTimer = null;

      if (!this.character.active || this.character.getDead()) return;
      if (this.character.getStateMachine().currentStateName !== ENEMY_STATES.CASTING) return;

      this.playAnimation(animEndCast);
      this.castSpell();

      this.character.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + animEndCast, () => {
        if (!this.character.getDead()) {
          this.character.getStateMachine().changeState(SHARED_STATES.IDLE);
        }
      });
    });
  }
}
