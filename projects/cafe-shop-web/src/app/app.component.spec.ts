import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app.component';

// 原本是 ng new 產生的範例測試（找「Hello, cafe-shop-web」、沒有提供 Router），一直是紅燈卻沒人發現
describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('顯示店名與購物車入口', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.logo')?.textContent).toContain('轉角咖啡');
    expect(el.querySelector('a[aria-label="購物車"]')).toBeTruthy();
  });

  it('沒登入時顯示「登入」', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('登入');
  });
});
