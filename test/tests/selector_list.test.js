import http from 'node:http';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import Crittr from '../../lib/classes/Crittr.class.js';
import { parseCss } from '../../lib/helper/cssAstAdapter.js';

const getSelectors = css => parseCss(css).stylesheet.rules[0].selectors;

describe('Selector lists', () => {
    describe('parsing', () => {
        test('splits a plain selector list', () => {
            expect(getSelectors('.a, .b ,.c { color: red; }')).toEqual(['.a', '.b', '.c']);
        });

        test('keeps commas inside functional pseudo-classes', () => {
            expect(getSelectors('.a:not(:is(:lang(ar), :lang(he))), .b:where(.c, .d) { color: red; }')).toEqual([
                '.a:not(:is(:lang(ar), :lang(he)))',
                '.b:where(.c, .d)',
            ]);
        });

        test('keeps commas inside quoted attribute values', () => {
            expect(getSelectors('[data-x="a,b"], .c { color: red; }')).toEqual(['[data-x="a,b"]', '.c']);
        });
    });

    describe('extraction', () => {
        let server;
        let url;

        beforeAll(async () => {
            server = http.createServer((_req, res) => {
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <style>
                            .first:not(:is(.x, .y)) { color: red; }
                            .second { color: green; }
                            .third { color: blue; }
                        </style>
                    </head>
                    <body>
                        <div class="first">1</div>
                        <div class="second">2</div>
                        <div class="third">3</div>
                    </body>
                    </html>
                `);
            });

            await new Promise(resolve => {
                server.listen(0, '127.0.0.1', () => {
                    url = `http://127.0.0.1:${server.address().port}/`;
                    resolve();
                });
            });
        });

        afterAll(async () => {
            await new Promise(resolve => server.close(resolve));
        });

        test('keeps the rule and the rules after it', async () => {
            const { critical } = await new Crittr({ urls: [url] }).run();
            const selectors = parseCss(critical).stylesheet.rules.flatMap(rule => rule.selectors);

            expect(selectors).toEqual(['.first:not(:is(.x, .y))', '.second', '.third']);
        });
    });
});
