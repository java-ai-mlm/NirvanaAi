export default {
	testDir: '.',
	testMatch: /.*\.spec\.mjs$/,
	timeout: 90_000,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: [['list'], ['html', { outputFolder: process.env.SENTINEL_OUT ? `${process.env.SENTINEL_OUT}/ui-report` : 'ui-report', open: 'never' }]],
	use: { trace: 'retain-on-failure', video: 'retain-on-failure' },
};
