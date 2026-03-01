/**
 * MSW (Mock Service Worker) server setup for integration tests.
 * This sets up interceptors for all external API calls.
 */
import { setupServer } from 'msw/node';
import { allHandlers } from './handlers';

// Create the mock server with all handlers
export const server = setupServer(...allHandlers);
