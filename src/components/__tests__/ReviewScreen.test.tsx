import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../../engine/analyze';
import { ReviewScreen } from '../ReviewScreen';

const noop = () => {};

function renderReview(text: string): string {
  const analysis = analyzeRequest(text);
  return renderToStaticMarkup(
    <ReviewScreen
      analysis={analysis}
      brief={analysis.brief}
      checklist={analysis.checklist}
      questions={analysis.questions}
      onChangeBriefSection={noop}
      onToggleChecklist={noop}
      onEditChecklist={noop}
      onAddChecklist={noop}
      onDeleteChecklist={noop}
      onEditQuestion={noop}
      onMoveQuestion={noop}
      onDeleteQuestion={noop}
      onAddQuestion={noop}
    />,
  );
}

describe('ReviewScreen zero-details notice', () => {
  const EXPECTED_NOTICE =
    'No project details were found. This may not be a project request. Paste a client message that describes the work to be done.';

  it('shows the no-project-details notice and keeps the Missing list when Confirmed=0 and Unclear=0', () => {
    const html = renderReview('Hello! Hope your week is going well. Thanks for reaching out.');
    expect(html).toContain(EXPECTED_NOTICE);
    expect(html).toContain('0 Confirmed');
    expect(html).toContain('0 Unclear');
    expect(html).toContain('11 Missing');
    expect(html).toContain('Open decisions (11)');
    expect(html).toContain('Missing: Pages &amp; scope');
  });

  it('does not show the notice when at least one Confirmed or Unclear item is found', () => {
    const html = renderReview('Build a modern website quickly.');
    expect(html).not.toContain(EXPECTED_NOTICE);
  });

  it('includes keyboard-accessible tablist attributes and main landmark controls', () => {
    const html = renderReview('Build a modern website quickly.');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-selected="true"');
  });

  it('shows the 30-second AI loading banner and disables the AI button while waiting', () => {
    const analysis = analyzeRequest('Build a modern website quickly.');
    const html = renderToStaticMarkup(
      <ReviewScreen
        analysis={analysis}
        brief={analysis.brief}
        checklist={analysis.checklist}
        questions={analysis.questions}
        aiLoading={true}
        onChangeBriefSection={noop}
        onToggleChecklist={noop}
        onEditChecklist={noop}
        onAddChecklist={noop}
        onDeleteChecklist={noop}
        onEditQuestion={noop}
        onMoveQuestion={noop}
        onDeleteQuestion={noop}
        onAddQuestion={noop}
      />,
    );
    expect(html).toContain('Asking AI, this can take up to 30 seconds');
    expect(html).toContain('disabled=""');
  });
});
