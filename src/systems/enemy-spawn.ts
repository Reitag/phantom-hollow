import { CHARACTERS, VFX } from '@/constants/asset-keys';
import {
  ARCHER_STATS,
  EVIL_WIZARD_STATS,
  FIRE_WORM_STATS,
  SKELETON_WARRIOR_STATS,
  ZOMBIE_STATS,
} from '@/constants/object-stats';
import { Archer } from '@/entities/characters/enemies/archer';
import { SkeletonWarrior } from '@/entities/characters/enemies/skeleton-warrior';
import { Zombie } from '@/entities/characters/enemies/zombie';
import { EvilWizzard } from '@/entities/characters/bosses/evil-wizzard';
import { FireWorm } from '@/entities/characters/bosses/fire-worm';
import { EnemySpawnData, Position, SaveGame, SpawnPoint } from '@/utils/types';
import { Z_POSITION } from '@/constants/z-position';
import { AiArcher } from '@/ai/enemies/ai-archer';
import { AiSkeletonWarrior } from '@/ai/enemies/ai-skeleton-warrior';
import { AiZombie } from '@/ai/enemies/ai-zombie';
import { AiFireWorm } from '@/ai/bosses/ai-fire-worm';
import { AiEvilWizard } from '@/ai/bosses/ai-evil-wizard';
import { ServiceKeys, ServiceLocator } from '@/infrastructure/service-locator';
import { CollisionService, GroupKeys } from '@/infrastructure/collision-service';
import { VFX_ANIMATION } from '@/constants/animation-keys';
import { QUEST_IDS } from '@/constants/quest-ids';
import { SaveService } from '@/infrastructure/save-service';
import { LevelOneScene } from '@/scenes/level-one-scene';
import { DESPAWN_DISTANCE, SPAWN_DISTANCE } from '@/constants/spawn-properies';

type EnemyType = 'skeleton' | 'zombie' | 'archer';

export class EnemySpawn {
  private readonly spawnDistance = SPAWN_DISTANCE;
  private readonly despawnDistance = DESPAWN_DISTANCE;

  private readonly spawnPositions: Record<EnemyType, SpawnPoint[]>;
  private readonly spawnBosses = {
    ['fire-worm']: 'fire-worm',
    ['evil-wizzard']: 'evil-wizzard',
  };

  private aiSkeletonWarrior = new AiSkeletonWarrior(
    ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer()
  );
  private aiZombie = new AiZombie(ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer());
  private aiArcher = new AiArcher(ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer());
  private player = ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer();
  private aiFireWorm: AiFireWorm | null = null;
  private aiEvilWizard: AiEvilWizard | null = null;

  constructor(private scene: Phaser.Scene) {
    const save = ServiceLocator.resolve(ServiceKeys.save);
    const spawns = this.loadEnemySpawnPoints();
    const bossSpawns = this.loadBossesSpawnPoints();

    this.spawnPositions = {
      skeleton: spawns['skeleton'] || [],
      zombie: spawns['zombie'] || [],
      archer: spawns['archer'] || [],
    };

    if (!save?.worldState.killedBosses.includes('evil-wizard')) {
      const evelWizzard = new EvilWizzard({
        scene: scene,
        position: bossSpawns[this.spawnBosses['evil-wizzard']],
        keyName: CHARACTERS.EVIL_WIZARD,
        frame: 0,
        facingRight: false,
        stats: {
          health: EVIL_WIZARD_STATS.HEALTH,
          speed: EVIL_WIZARD_STATS.WALK,
          damage: {
            meleeAttack: undefined,
            spellPower: EVIL_WIZARD_STATS.SPELL_POWER,
          },
          defense: 1,
          casting: true,
          aggro: true,
        },
        isBoss: true,
      }).setDepth(Z_POSITION.ENEMY);

      CollisionService.resolveGroup(GroupKeys.enemy)?.add(evelWizzard, true);
      this.aiEvilWizard = new AiEvilWizard(
        evelWizzard,
        ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer()
      );
    } else {
      // Main Quest
      if (SaveService.getQuestState(QUEST_IDS.MAIN_QUEST) === 'completed') {
        (this.scene as LevelOneScene).onEvilWizardDied({ x: 18600, y: 415 });
      }
    }

    if (!save?.worldState.killedBosses.includes('fire-worm')) {
      const fireWorm = new FireWorm({
        scene: scene,
        position: bossSpawns[this.spawnBosses['fire-worm']],
        keyName: CHARACTERS.FIRE_WORM,
        frame: 0,
        facingRight: false,
        stats: {
          health: FIRE_WORM_STATS.HEALTH,
          speed: FIRE_WORM_STATS.WALK,
          damage: {
            meleeAttack: undefined,
            spellPower: FIRE_WORM_STATS.SPELL_POWER,
          },
          defense: 1,
          casting: true,
          aggro: true,
        },
        isBoss: true,
      }).setDepth(Z_POSITION.ENEMY);

      CollisionService.resolveGroup(GroupKeys.enemy)?.add(fireWorm, true);
      this.aiFireWorm = new AiFireWorm(
        fireWorm,
        ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer()
      );
    }
  }

  public update(time: number, delta: number): void {
    this.aiSkeletonWarrior.update(delta);
    this.aiZombie.update(delta);
    this.aiArcher.update(delta);
    this.aiFireWorm?.update(time, delta);
    this.aiEvilWizard?.update(time, delta);

    const playerX = Math.round(this.player.x);

    this.handleSpawn(playerX, 'skeleton', (pos) => this.spawnSkeleton(pos));
    this.handleSpawn(playerX, 'zombie', (pos) => this.spawnZombie(pos));
    this.handleSpawn(playerX, 'archer', (pos) => this.spawnArcher(pos));

    this.handleDespawn(playerX);
  }

  private handleSpawn(playerX: number, type: EnemyType, spawnFn: (pos: SpawnPoint) => void): void {
    const spawnArray = this.spawnPositions[type];

    for (const pos of spawnArray) {
      if (!pos.isSpawned && pos.isAlive && Math.abs(playerX - pos.x) < this.spawnDistance) {
        pos.isSpawned = true;

        const respawn = this.scene.add
          .sprite(pos.x, pos.y + 10, VFX.RESPAWN_VFX, 0)
          .setDepth(Z_POSITION.MISC);

        respawn.play(VFX_ANIMATION.RESPAWN.MAIN, true);
        respawn.once(
          Phaser.Animations.Events.ANIMATION_COMPLETE,
          (anim: Phaser.Animations.Animation) => {
            respawn.destroy();
            if (
              !this.scene ||
              !this.scene.sys.isActive() ||
              this.scene.sys.settings.status >= Phaser.Scenes.SHUTDOWN
            )
              return;
            spawnFn(pos);
          }
        );
      }
    }
  }

  private handleDespawn(playerX: number): void {
    const aiList = [this.aiSkeletonWarrior, this.aiZombie, this.aiArcher];
    for (const ai of aiList) {
      const enemies = ai.getEnemies();
      enemies.forEach((enemy) => {
        const { unit, spawn } = enemy;
        if (unit.getDead()) return;

        const distance = Math.abs(unit.x - playerX);
        if (distance > this.despawnDistance) {
          if (spawn) spawn.isSpawned = false;
          ai.despawnEnemy(unit);
        }
      });
    }
  }

  private spawnSkeleton(spawnPoint: SpawnPoint): void {
    const skeleton = new SkeletonWarrior({
      scene: this.scene,
      position: { x: spawnPoint.x, y: spawnPoint.y },
      keyName: CHARACTERS.SKELETON_WARRIOR,
      frame: 0,
      facingRight: false,
      stats: {
        health: SKELETON_WARRIOR_STATS.HEALTH,
        speed: SKELETON_WARRIOR_STATS.WALK,
        damage: {
          meleeAttack: SKELETON_WARRIOR_STATS.HIT,
          spellPower: undefined,
        },
        defense: undefined,
        casting: false,
        aggro: true,
      },
      isBoss: false,
    });

    skeleton.setDepth(Z_POSITION.ENEMY);
    this.aiSkeletonWarrior.addEnemy(skeleton, spawnPoint);

    CollisionService.resolveGroup(GroupKeys.enemy)?.add(skeleton, true);
  }

  private spawnZombie(spawnPoint: SpawnPoint): void {
    const zombie = new Zombie({
      scene: this.scene,
      position: { x: spawnPoint.x, y: spawnPoint.y },
      keyName: CHARACTERS.ZOMBIE,
      frame: 0,
      facingRight: false,
      stats: {
        health: ZOMBIE_STATS.HEALTH,
        speed: ZOMBIE_STATS.WALK,
        damage: {
          meleeAttack: ZOMBIE_STATS.HIT,
          spellPower: undefined,
        },
        defense: undefined,
        casting: false,
        aggro: true,
      },
      isBoss: false,
    });

    zombie.setDepth(Z_POSITION.ENEMY);
    this.aiZombie.addEnemy(zombie, spawnPoint);

    CollisionService.resolveGroup(GroupKeys.enemy)?.add(zombie, true);
  }

  private spawnArcher(spawnPoint: SpawnPoint): void {
    const archer = new Archer({
      scene: this.scene,
      position: { x: spawnPoint.x, y: spawnPoint.y },
      keyName: CHARACTERS.ARCHER,
      frame: 0,
      facingRight: false,
      stats: {
        health: ARCHER_STATS.HEALTH,
        speed: 0,
        damage: {
          meleeAttack: undefined,
          spellPower: undefined,
        },
        defense: undefined,
        casting: false,
        aggro: true,
      },
      isBoss: false,
    });

    archer.setDepth(Z_POSITION.ENEMY);
    this.aiArcher.addEnemy(archer, spawnPoint);

    CollisionService.resolveGroup(GroupKeys.enemy)?.add(archer, true);
  }

  private loadEnemySpawnPoints(): Record<string, EnemySpawnData[]> {
    const result: Record<string, EnemySpawnData[]> = {};

    const map = ServiceLocator.resolve(ServiceKeys.map);
    const objectLayer = map.getObjectLayer('spawn-layer');
    if (!objectLayer) return result;

    for (const obj of objectLayer.objects) {
      if (obj.name !== 'enemy-spawn') continue;

      const spawnType = obj.properties.find(
        (p: { name: string; type: string; value: string }) => p.name === 'enemy'
      )?.value;

      if (!spawnType) continue;
      if (!result[spawnType]) result[spawnType] = [];
      if (!obj.x || !obj.y) continue;

      result[spawnType].push({
        x: obj.x,
        y: obj.y + 8,
        type: spawnType,
        isSpawned: false,
        isAlive: true,
      });
    }

    return result;

    // Using this section for testing enemy behaviour
    /*const test: Record<string, EnemySpawnData[]> = {};
    test['skeleton'] = [];
    test['skeleton'].push({
      x: 6656,
      y: 328,
      type: 'skeleton',
      isSpawned: false,
      isAlive: true,
    });

    return test;*/
  }

  private loadBossesSpawnPoints(): Record<string, Position> {
    const result: Record<string, Position> = {};

    const map = ServiceLocator.resolve(ServiceKeys.map);
    const objectLayer = map.getObjectLayer('spawn-layer');
    if (!objectLayer) return result;

    for (const obj of objectLayer.objects) {
      if (obj.name !== 'enemy-spawn') continue;

      const bossType = obj.properties.find(
        (p: { name: string; type: string; value: string }) => p.name === 'boss'
      )?.value;

      if (!bossType) continue;
      if (!obj.x || !obj.y) continue;

      result[bossType] = {
        x: obj.x,
        y: obj.y,
      };
    }

    return result;
  }
}
