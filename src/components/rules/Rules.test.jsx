// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import GeneralRules from './Rules';
import RulesSearch from './RulesSearch';
import { useRules } from '../../data/dataService';

// Mock the hooks
vi.mock('../../data/dataService', () => ({
   useRules: vi.fn(() => ({ data: [], loading: false })),
}));

vi.mock('../../context/RuleVersionContext', () => ({
   useRuleVersion: vi.fn(() => ({ ruleVersion: '5e' })),
}));

vi.mock('./RulesSearch', () => ({
   default: vi.fn(() => <div>RulesSearch Mock</div>),
}));

// Loading and error branches are locked by Rules.dataError.test.jsx
// (loading render + "Loading rules" text, error state, retry, no-print);
// RulesSearch's internal list behaviour is locked by RulesSearch.test.jsx.
describe('GeneralRules', () => {
   beforeEach(() => {
      vi.clearAllMocks();
   });

   it('renders RulesSearch with the fetched rules and active rule version', () => {
      const rulesData = [{ index: 'rule1', name: 'Test Rule' }];
      useRules.mockReturnValueOnce({
         data: rulesData,
         loading: false,
      });

      render(<GeneralRules />);

      expect(screen.getByText('RulesSearch Mock')).toBeInTheDocument();
      // The lane's contract with RulesSearch: forward the fetched rules and
      // the rule version from context (asserted on the mock's recorded props,
      // not the mock's rendered output).
      const [props] = RulesSearch.mock.calls.at(-1);
      expect(props.rules).toEqual(rulesData);
      expect(props.ruleVersion).toBe('5e');
   });

   // Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
   // page title): the rules-lane .page-header + h1.card-title pattern
   // (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
   // lane content.
   it('renders exactly one h1 with the lane title, above the lane content', () => {
      useRules.mockReturnValue({
         data: [{ index: 'rule1', name: 'Test Rule' }],
         loading: false,
      });

      render(<GeneralRules />);

      const headings = document.querySelectorAll('h1');
      expect(headings).toHaveLength(1);
      const heading = headings[0];
      expect(heading).toHaveTextContent('General Rules');
      expect(heading).toHaveClass('card-title');
      const pageHeader = heading.closest('.page-header');
      expect(pageHeader).not.toBeNull();

      // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
      // pattern): the header precedes the RulesSearch content.
      const laneContent = screen.getByText('RulesSearch Mock');
      expect(pageHeader.compareDocumentPosition(laneContent)
         & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
   });
});
