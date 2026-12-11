import { QuestState, SaveGame } from '@/utils/types';

const DEFAULT_SAVE: SaveGame = {
  scene: undefined,
  spawn: null,
  inventory: [],
  health: undefined,
  coins: 0,
  buffs: [],
  quests: {},
  score: {
    dmgDone: 0,
    dmgRecieved: 0,
    enemiesDefeated: 0,
    goldEarned: 0,
  },
  worldState: {
    openedChest: [],
    killedBosses: [],
    droppedLoot: [],
    activePedestal: null,
  },
};

export class SaveService {
  private static timer: ReturnType<typeof setInterval>;

  private static OLD_SAVE_KEY = 'phantom-hollow-save-data';
  private static SAVE_KEY = 'embercrest-rising-save-data';
  private static isDirty = false;

  private static currentSave: SaveGame = structuredClone(DEFAULT_SAVE);
  private static beforeUnloadHandler: (() => void) | null = null;

  static get data(): SaveGame {
    return this.currentSave;
  }

  static start(): void {
    clearInterval(this.timer);

    if (!this.beforeUnloadHandler) {
      this.beforeUnloadHandler = () => {
        if (this.isDirty) {
          this.commit();
          this.isDirty = false;
        }
      };
      window.addEventListener('beforeunload', this.beforeUnloadHandler);
    }

    this.timer = setInterval(() => {
      if (this.isDirty) {
        this.commit();
        this.isDirty = false;
      }
    }, 5000);
  }

  static load(): SaveGame {
    try {
      let data = localStorage.getItem(this.SAVE_KEY);

      // Check old key
      if (!data) {
        const oldData = localStorage.getItem(this.OLD_SAVE_KEY);

        if (oldData) {
          data = oldData;
          localStorage.setItem(this.SAVE_KEY, oldData);
          localStorage.removeItem(this.OLD_SAVE_KEY);
        }
        // --- end of checking old key
      }

      if (!data) {
        this.currentSave = structuredClone(DEFAULT_SAVE);
        return this.currentSave;
      }

      const parsed = JSON.parse(data);

      this.currentSave = {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        score: {
          ...DEFAULT_SAVE.score,
          ...parsed?.score,
        },
        worldState: {
          ...DEFAULT_SAVE.worldState,
          ...parsed?.worldState,
        },
      };
    } catch {
      console.warn('Failed to load save data from localStorage');
      this.currentSave = structuredClone(DEFAULT_SAVE);
    }

    return this.currentSave;
  }

  static commit(): void {
    try {
      localStorage.setItem(this.SAVE_KEY, JSON.stringify(this.currentSave));
    } catch {
      console.warn('Failed to save data to localStorage');
    }
  }

  static patch(data: Partial<SaveGame>): void {
    this.currentSave = {
      ...this.currentSave,
      ...data,
    };

    if (!this.isDirty) {
      this.isDirty = true;
    }
  }

  static setQuestState(questId: string, state: QuestState) {
    const quests = this.currentSave.quests ?? {};
    quests[questId] = state;

    this.patch({ quests });
  }

  static getQuestState(questId: string): QuestState {
    return this.currentSave.quests?.[questId] ?? 'pending';
  }

  static hasSave(): boolean {
    try {
      return (
        localStorage.getItem(this.SAVE_KEY) !== null ||
        localStorage.getItem(this.OLD_SAVE_KEY) !== null
      );
    } catch {
      return false;
    }
  }

  static clear(isTotalRemove = false): void {
    if (isTotalRemove) {
      try {
        localStorage.removeItem(this.SAVE_KEY);
        // Old key
        localStorage.removeItem(this.OLD_SAVE_KEY);
      } catch {
        console.warn('Failed to remove save data from localStorage');
      }
    }

    if (this.beforeUnloadHandler) {
      window.removeEventListener('beforeunload', this.beforeUnloadHandler);
      this.beforeUnloadHandler = null;
    }

    this.currentSave = structuredClone(DEFAULT_SAVE);
    this.isDirty = false;
    clearInterval(this.timer);
  }
}
