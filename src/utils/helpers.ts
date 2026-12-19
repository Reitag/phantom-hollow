export function isArcadePhysicsBody(
  body: Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | MatterJS.BodyType | null
): body is Phaser.Physics.Arcade.Body {
  if (body === undefined || body === null) {
    return false;
  }
  return body instanceof Phaser.Physics.Arcade.Body;
}

export function isSoundAlive(
  sound: Phaser.Sound.BaseSound | null | undefined
): sound is Phaser.Sound.WebAudioSound {
  if (!sound || sound.pendingRemove) {
    return false;
  }

  if ('gainNode' in sound && !(sound as { gainNode: unknown }).gainNode) {
    return false;
  }

  return Boolean((sound as unknown as { currentConfig?: unknown }).currentConfig);
}

export function isAnimationKeyExist(...keys: (string | undefined)[]): boolean {
  return keys.every((key) => typeof key === 'string' && key.length > 0);
}

export function isValidTeleportPosition(
  layers: Phaser.Tilemaps.TilemapLayer[] | null
): (x: number, y: number) => boolean {
  return (x: number, y: number): boolean => {
    if (!layers || layers.length === 0) {
      return true;
    }

    for (const layer of layers) {
      const tile = layer.getTileAtWorldXY(x, y);
      if (tile && tile.collides) {
        return false;
      }
    }

    return true;
  };
}

export function playAnimation(
  object: Phaser.GameObjects.Sprite,
  key: string | undefined,
  force = false
): void {
  if (!object || !key) return;
  if (!force && object.anims.currentAnim?.key === key) return;
  object.anims.play(key, true);
}

export function require<T>(value: T | null | undefined, msg: string): NonNullable<T> {
  if (value == null) throw new Error(msg);

  return value;
}

export function getUiCoords(
  coords: Phaser.Types.Tilemaps.TiledObject[],
  name: string
): { x: number; y: number } {
  const obj = coords.find((c) => c.name === name);

  if (!obj || obj.x == null || obj.y == null) {
    throw new Error(`UI coords "${name}" not found`);
  }

  return { x: obj.x, y: obj.y };
}
