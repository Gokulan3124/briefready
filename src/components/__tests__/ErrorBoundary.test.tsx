import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorBoundary } from '../ErrorBoundary';

function SafeChild() {
  return <div>BriefReady OK</div>;
}

describe('ErrorBoundary', () => {
  it('renders children normally when no error is thrown', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <SafeChild />
      </ErrorBoundary>,
    );
    expect(html).toContain('BriefReady OK');
  });

  it('returns fallback recovery UI state from getDerivedStateFromError', () => {
    const derived = ErrorBoundary.getDerivedStateFromError(new Error('Simulated crash'));
    expect(derived.hasError).toBe(true);
    expect(derived.message).toBe('Simulated crash');

    const boundary = new ErrorBoundary({ children: <SafeChild /> });
    boundary.state = derived;
    const fallbackHtml = renderToStaticMarkup(boundary.render() as React.ReactElement);
    expect(fallbackHtml).toContain('Something went wrong in BriefReady');
    expect(fallbackHtml).toContain('Reset draft &amp; reload');
    expect(fallbackHtml).toContain('Try again');
  });
});
