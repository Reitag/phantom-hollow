import { GameSettings } from '@/utils/types';

export class SettingsService {
  private static SETTINGS_KEY = 'embercrest-rising-settings';
  private static currentSettings: GameSettings = SettingsService.getDefaults();

  public static getDefaults(): GameSettings {
    const isElectron = Boolean(window.electronAPI);
    return {
      musicVolume: 0.4, // 40% Volume
      sfxVolume: 0.8, // 80% Volume
      fullscreen: isElectron, // true for PC, false for browser
    };
  }

  static get data(): GameSettings {
    return this.currentSettings;
  }

  static load(): GameSettings {
    const defaults = this.getDefaults();
    let raw: string | null = null;

    try {
      raw = localStorage.getItem(this.SETTINGS_KEY);
      if (!raw) {
        this.currentSettings = { ...defaults };
        return this.currentSettings;
      }

      const parsed = JSON.parse(raw);
      this.currentSettings = {
        ...defaults,
        ...parsed,
      };
    } catch {
      this.currentSettings = { ...defaults };
    }

    // In browser, browsers block automatic fullscreen on page load,
    // so force fullscreen to false without creating a localStorage entry if none existed
    if (raw && !window.electronAPI && this.currentSettings.fullscreen) {
      this.currentSettings.fullscreen = false;
      this.commit();
    }

    return this.currentSettings;
  }

  static patch(data: Partial<GameSettings>): void {
    this.currentSettings = {
      ...this.currentSettings,
      ...data,
    };
    this.commit();
  }

  static commit(): void {
    try {
      localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(this.currentSettings));
    } catch {
      console.warn('Failed to save settings to localStorage');
    }
  }

  static reset(): void {
    this.currentSettings = this.getDefaults();
    try {
      localStorage.removeItem(this.SETTINGS_KEY);
    } catch {
      console.warn('Failed to remove settings from localStorage');
    }
  }

  static hasSavedSettings(): boolean {
    try {
      return localStorage.getItem(this.SETTINGS_KEY) !== null;
    } catch {
      return false;
    }
  }
}
