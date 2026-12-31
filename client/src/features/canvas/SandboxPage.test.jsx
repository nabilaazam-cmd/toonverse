import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { login, logout } from '../../mocks/authMocks.js';
import AppRouter from '../../routes/AppRouter.jsx';
import CanvasEditor from './CanvasEditor.jsx';

// The sandbox (Task 6.22) in the real app: the real routes, header, login state and canvas editor, with the
// mock API of FYP 1. Only the browser's canvas is replaced, because jsdom can't draw. How the drawing looks
// is checked in the browser, not here.
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

// The real editor, wrapped so that the tests can read the drawing the page gives it.
vi.mock('./CanvasEditor.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: vi.fn(actual.default) };
});

const NOTICE = 'Sandbox: your drawing is not saved. It is lost when you leave this page.';

// Konva fills a small canvas with rgb(40, 40, 40) and reads it back when it starts.
function fakeContext() {
  const getImageData = (x, y, width, height) => ({
    data: new Uint8ClampedArray(width * height * 4).fill(40),
  });
  return new Proxy({ getImageData }, { get: (target, key) => target[key] ?? (() => {}) });
}

let getContextSpy;
beforeAll(() => {
  getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => fakeContext());
});
afterAll(() => {
  getContextSpy.mockRestore();
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await logout();
  localStorage.clear();
});

// The app has one router for its whole life. Changing the address and telling it so, as the Back button
// does, opens a page without a link.
async function openApp(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  const view = render(
    <AuthProvider>
      <AppRouter />
    </AuthProvider>,
  );
  await screen.findByRole('navigation', { name: 'Main' });
  return view;
}

async function clickLink(name) {
  await act(async () => fireEvent.click(await screen.findByRole('link', { name })));
}

function notice() {
  return screen.getByRole('complementary', { name: 'Sandbox notice' });
}

function shapes() {
  return CanvasEditor.mock.lastCall[0].scene.layers[0].shapes;
}

function isUndoAvailable() {
  return screen.getByRole('button', { name: 'Undo' }).getAttribute('aria-disabled') !== 'true';
}

function chooseTool(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function drag(container) {
  const target = container.querySelector('.konvajs-content');
  const at = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, button: 0 });
  fireEvent.pointerDown(target, at(10, 10));
  fireEvent.pointerMove(target, at(40, 40));
  fireEvent.pointerUp(target, at(40, 40));
}

describe('who can open /sandbox', () => {
  it('a visitor: the editor and the notice with a Register link', async () => {
    await openApp('/sandbox');

    expect(await screen.findByRole('link', { name: 'Log in' })).toBeTruthy();
    expect(window.location.pathname).toBe('/sandbox');
    expect(screen.getByRole('heading', { level: 1, name: 'Canvas sandbox' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Canvas editor' })).toBeTruthy();
    expect(within(notice()).getByText(NOTICE)).toBeTruthy();
    expect(within(notice()).getByRole('link').getAttribute('href')).toBe('/register');
    expect(screen.queryByRole('complementary', { name: 'Guest mode' })).toBeNull();
  });

  it('a guest, from Discover: the notice is separate from the guest banner', async () => {
    await openApp('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Continue as guest' }));
    await clickLink('Try the canvas (sandbox)');

    expect(window.location.pathname).toBe('/sandbox');
    expect(screen.getByRole('region', { name: 'Canvas editor' })).toBeTruthy();
    expect(within(notice()).getByText(NOTICE)).toBeTruthy();
    expect(within(notice()).getByRole('link').getAttribute('href')).toBe('/register');
    const banner = screen.getByRole('complementary', { name: 'Guest mode' });
    expect(banner.textContent).toContain('You are browsing as a guest.');
  });

  it('a logged-in user, from Discover: the same notice without a Register link', async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
    await openApp('/');
    expect(await screen.findByRole('button', { name: 'Log out' })).toBeTruthy();
    await clickLink('Try the canvas (sandbox)');

    expect(window.location.pathname).toBe('/sandbox');
    expect(screen.getByRole('region', { name: 'Canvas editor' })).toBeTruthy();
    expect(within(notice()).getByText(NOTICE)).toBeTruthy();
    expect(within(notice()).queryByRole('link')).toBeNull();
  });
});

describe('drawing in the sandbox', () => {
  it('draws with the brush and the eraser, and the hand does not draw', async () => {
    const { container } = await openApp('/sandbox');
    expect(shapes()).toEqual([]);

    drag(container);
    expect(shapes().map((shape) => shape.tool)).toEqual(['brush']);

    chooseTool('Eraser');
    drag(container);
    expect(shapes().map((shape) => shape.tool)).toEqual(['brush', 'eraser']);

    chooseTool('Hand');
    drag(container);
    expect(shapes()).toHaveLength(2);
  });

  it('saves nothing: no request, no browser storage and no Save button', async () => {
    const { container } = await openApp('/sandbox');
    const fetchSpy = vi.fn();
    const openDatabase = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubGlobal('indexedDB', { open: openDatabase });
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    drag(container);
    await clickLink('Discover');

    expect(shapes()).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(openDatabase).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('starts empty again after leaving, and offers no draft', async () => {
    const { container } = await openApp('/sandbox');
    drag(container);
    expect(shapes()).toHaveLength(1);
    expect(isUndoAvailable()).toBe(true);

    await clickLink('Discover');
    expect(screen.queryByRole('region', { name: 'Canvas editor' })).toBeNull();
    await clickLink('Try the canvas (sandbox)');

    expect(shapes()).toEqual([]);
    expect(isUndoAvailable()).toBe(false);
    expect(screen.queryByRole('button', { name: /save|restore|discard/i })).toBeNull();
  });
});
