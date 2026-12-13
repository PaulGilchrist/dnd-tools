// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Loading from './Loading';

describe('Loading', () => {
    it('renders a loading indicator message while data loads', () => {
        render(<Loading />);
        expect(screen.getByText('Loading monsters...')).toBeInTheDocument();
    });
});
