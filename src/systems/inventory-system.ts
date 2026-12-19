import { QUEST_IDS } from '@/constants/quest-ids';
import { PanelService } from '@/infrastructure/panel-service';
import { SaveService } from '@/infrastructure/save-service';
import { ServiceKeys, ServiceLocator } from '@/infrastructure/service-locator';
import { InventoryItem, InventorySlot } from '@/utils/types';

export class InventorySystem {
  private slots: (InventorySlot | null)[];
  private panel: PanelService;

  constructor() {
    this.panel = ServiceLocator.resolve(ServiceKeys.panel);
    this.slots = Array(this.panel.inventoryBar.cellQuantity).fill(null);
  }

  public getSlot(index: number): InventorySlot | null {
    return this.slots[index] ?? null;
  }

  public canAdd(item: InventoryItem, quantity: number = 1): boolean {
    let remaining = quantity;

    for (const slot of this.slots) {
      if (!slot) continue;
      if (slot.item.id !== item.id) continue;

      const freeInStack = slot.item.maxStack - slot.quantity;
      if (freeInStack > 0) {
        remaining -= Math.min(freeInStack, remaining);
        if (remaining <= 0) return true;
      }
    }

    if (remaining > 0) {
      const emptySlots = this.slots.filter((slot) => slot === null).length;
      const capacityFromEmpty = emptySlots * item.maxStack;

      return remaining <= capacityFromEmpty;
    }

    return true;
  }

  public addItem(item: InventoryItem, quantity = 1): void {
    // Quest item
    if (item.id === 'fireworm-fang') {
      const player = ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer();
      const scene = player.scene;

      player.setQuestStatus(QUEST_IDS.ALCHEMIST_FIREWORM, false);
      scene.events.emit('fireworm-fang:looted');
    }

    if (item.id === 'arcane-shard') {
      const player = ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer();
      const scene = player.scene;
      scene.events.emit('crystal-shrine:looted');
    }

    for (const slot of this.slots) {
      if (!slot || slot.item.id !== item.id) continue;

      const free = item.maxStack - slot.quantity;
      if (free <= 0) continue;

      const add = Math.min(free, quantity);
      slot.quantity += add;
      quantity -= add;
      if (quantity <= 0) {
        this.updateUI();
        this.saveToData();
        return;
      }
    }

    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i]) {
        const toAdd = Math.min(item.maxStack, quantity);
        this.slots[i] = { item, quantity: toAdd };
        quantity -= toAdd;

        if (quantity <= 0) {
          this.updateUI();
          this.saveToData();
          return;
        }
      }
    }
  }

  public useSlot(index: number, quantity: number = 1): void {
    const slot = this.slots[index];
    if (!slot) return;

    if (!slot.item.use()) return;

    slot.quantity -= quantity;
    if (slot.quantity <= 0) {
      this.slots[index] = null;
    }
    this.updateUI();
    this.saveToData();
  }

  public swapSlots(from: number, to: number): void {
    [this.slots[from], this.slots[to]] = [this.slots[to], this.slots[from]];
    this.updateUI();
    this.saveToData();
  }

  public destroySlot(index: number): void {
    const slot = this.slots[index];

    if (slot) {
      const player = ServiceLocator.resolve(ServiceKeys.playerHandler).getPlayer();
      const scene = player.scene;

      if (slot.item.id === 'fireworm-fang') {
        scene.events.emit('fireworm-fang:dropped');
      }

      if (slot.item.id === 'arcane-shard') {
        scene.events.emit('crystal-shrine:dropped');
      }
    }

    this.slots[index] = null;
    this.updateUI();
    this.saveToData();
  }

  public destroySlots(): void {
    //this.slots.length = 0;
    //this.slots = Array(this.panel.inventoryBar.cellQuantity).fill(null);
  }

  public getSlots(): (InventorySlot | null)[] {
    return [...this.slots];
  }

  public getItemIndex(id: string): number | undefined {
    let index = 0;
    for (const slot of this.slots) {
      if (!slot) {
        ++index;
        continue;
      }
      if (slot.item.id !== id) {
        ++index;
        continue;
      }
      if (slot.item.id === id) return index;
    }
    return undefined;
  }

  public loadDataSlots(slots: (InventorySlot | null)[]) {
    this.slots = slots;
    this.updateUI();
  }

  public updateUI(): void {
    this.slots.forEach((slot, index) => {
      if (slot) {
        this.panel.inventoryBar.setIcon(index, slot.item.iconKey, slot.quantity);
      } else {
        this.panel.inventoryBar.removeIcon(index);
      }
    });
  }

  private saveToData(): void {
    SaveService.patch({
      inventory: this.slots.map((slot) => {
        return slot ? { id: slot.item.id, quantity: slot.quantity } : null;
      }),
    });
  }
}
