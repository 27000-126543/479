import { GameState, TimePeriod, Weather } from './types';

export class GameStateManager {
  private state: GameState;
  private tickInterval: NodeJS.Timeout | null = null;
  private listeners: Set<(state: GameState) => void> = new Set();

  constructor() {
    this.state = {
      time: 8 * 60,
      timePeriod: 'morning_peak',
      weather: 'sunny',
      day: 1,
      isMagicTide: false,
      globalMultiplier: 1
    };
  }

  getState(): GameState {
    return { ...this.state };
  }

  setWeather(weather: Weather) {
    this.state.weather = weather;
    this.updateMultipliers();
    this.notifyListeners();
  }

  setMagicTide(active: boolean) {
    this.state.isMagicTide = active;
    this.updateMultipliers();
    this.notifyListeners();
  }

  private updateMultipliers() {
    let mult = 1;
    
    switch (this.state.weather) {
      case 'sunny': mult *= 1.1; break;
      case 'cloudy': mult *= 1.0; break;
      case 'rainy': mult *= 0.85; break;
      case 'stormy': mult *= 0.6; break;
      case 'magic_tide': mult *= 1.5; break;
    }

    switch (this.state.timePeriod) {
      case 'morning_peak': mult *= 1.5; break;
      case 'daytime': mult *= 1.0; break;
      case 'evening_peak': mult *= 1.4; break;
      case 'night': mult *= 0.5; break;
    }

    if (this.state.isMagicTide) {
      mult *= 1.3;
    }

    this.state.globalMultiplier = mult;
  }

  tick(minutes: number = 1) {
    this.state.time += minutes;
    
    if (this.state.time >= 24 * 60) {
      this.state.time = 0;
      this.state.day++;
      this.randomizeWeather();
    }

    this.updateTimePeriod();
    this.notifyListeners();
  }

  private updateTimePeriod() {
    const hour = Math.floor(this.state.time / 60);
    
    if (hour >= 7 && hour < 9) {
      this.state.timePeriod = 'morning_peak';
    } else if (hour >= 9 && hour < 17) {
      this.state.timePeriod = 'daytime';
    } else if (hour >= 17 && hour < 19) {
      this.state.timePeriod = 'evening_peak';
    } else {
      this.state.timePeriod = 'night';
    }
  }

  private randomizeWeather() {
    const weathers: Weather[] = ['sunny', 'sunny', 'cloudy', 'cloudy', 'rainy', 'stormy'];
    const rand = Math.random();
    
    if (rand < 0.1) {
      this.state.weather = 'magic_tide';
      this.state.isMagicTide = true;
      setTimeout(() => {
        this.state.isMagicTide = false;
        if (this.state.weather === 'magic_tide') {
          this.state.weather = 'cloudy';
        }
        this.updateMultipliers();
        this.notifyListeners();
      }, 3 * 60 * 60 * 1000 / 60);
    } else {
      this.state.weather = weathers[Math.floor(Math.random() * weathers.length)];
    }
    
    this.updateMultipliers();
  }

  start(autoTick: boolean = true, tickMs: number = 2000) {
    if (autoTick && !this.tickInterval) {
      this.tickInterval = setInterval(() => {
        this.tick(10);
      }, tickMs);
    }
  }

  stop() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  subscribe(listener: (state: GameState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener({ ...this.state }));
  }

  formatTime(): string {
    const hour = Math.floor(this.state.time / 60);
    const minute = Math.floor(this.state.time % 60);
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  }
}

export const gameStateManager = new GameStateManager();
