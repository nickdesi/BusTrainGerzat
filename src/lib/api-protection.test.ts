/**
 * @jest-environment node
 */
import {
    checkApiRateLimit,
    checkSameOriginRequest,
    getClientIp,
    protectApiRequest,
} from './api-protection';

function fakeRequest(headers: Record<string, string>): Request {
    return { headers: new Headers(headers) } as Request;
}

describe('getClientIp', () => {
    it('falls back to loopback when the header is missing', () => {
        expect(getClientIp(fakeRequest({}))).toBe('127.0.0.1');
    });

    it('returns the first address of a forwarded chain', () => {
        expect(getClientIp(fakeRequest({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    });

    it('trims whitespace and handles an empty header', () => {
        expect(getClientIp(fakeRequest({ 'x-forwarded-for': '  198.51.100.4  ' }))).toBe('198.51.100.4');
        expect(getClientIp(fakeRequest({ 'x-forwarded-for': '' }))).toBe('127.0.0.1');
    });
});

describe('checkSameOriginRequest', () => {
    it('allows requests without host or origin information', () => {
        expect(checkSameOriginRequest(fakeRequest({}))).toBeNull();
        expect(checkSameOriginRequest(fakeRequest({ host: 'gerzatlive.desimone.fr' }))).toBeNull();
    });

    it('allows a same-origin request', () => {
        const response = checkSameOriginRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            origin: 'https://gerzatlive.desimone.fr',
            referer: 'https://gerzatlive.desimone.fr/app',
        }));

        expect(response).toBeNull();
    });

    it('rejects a cross-origin request', () => {
        const response = checkSameOriginRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            origin: 'https://evil.example',
        }));

        expect(response).not.toBeNull();
        expect(response?.status).toBe(403);
    });

    it('rejects a cross-origin referer', () => {
        const response = checkSameOriginRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            referer: 'https://evil.example/attack.html',
        }));

        expect(response?.status).toBe(403);
    });

    it('rejects malformed origin and referer values', () => {
        expect(checkSameOriginRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            origin: 'not a url',
        }))?.status).toBe(403);

        expect(checkSameOriginRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            referer: '//missing-scheme',
        }))?.status).toBe(403);
    });
});

describe('checkApiRateLimit', () => {
    /** Spend the 120 requests of the window and assert every one was allowed. */
    function exhaustWindow(request: Request, scope: string): void {
        for (let i = 0; i < 120; i++) {
            expect(checkApiRateLimit(request, scope)).toBeNull();
        }
    }

    it('allows requests under the limit and blocks past it', () => {
        const request = fakeRequest({ 'x-forwarded-for': '192.0.2.1' });

        exhaustWindow(request, 'rate-limit-test');

        const blocked = checkApiRateLimit(request, 'rate-limit-test');
        expect(blocked?.status).toBe(429);
    });

    it('scopes limits separately', () => {
        const request = fakeRequest({ 'x-forwarded-for': '192.0.2.2' });

        exhaustWindow(request, 'scope-a');

        expect(checkApiRateLimit(request, 'scope-a')?.status).toBe(429);
        expect(checkApiRateLimit(request, 'scope-b')).toBeNull();
    });
});

describe('protectApiRequest', () => {
    it('blocks cross-origin requests', () => {
        const response = protectApiRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            origin: 'https://evil.example',
            'x-forwarded-for': '192.0.2.3',
        }), 'protect-origin');

        expect(response?.status).toBe(403);
    });

    it('lets same-origin requests through', () => {
        const response = protectApiRequest(fakeRequest({
            host: 'gerzatlive.desimone.fr',
            origin: 'https://gerzatlive.desimone.fr',
            'x-forwarded-for': '192.0.2.4',
        }), 'protect-same-origin');

        expect(response).toBeNull();
    });
});
