import Mineflayer from 'mineflayer';
import { sleep, getRandom } from "./utils.ts";
import CONFIG from "../config.json" assert {type: 'json'};

let loop: NodeJS.Timeout | undefined;
let bot: Mineflayer.Bot | undefined;
let isReconnecting = false;

const cleanup = (): void => {
	clearInterval(loop);
	loop = undefined;
};

const reconnect = async (): Promise<void> => {
	if (isReconnecting) return;
	isReconnecting = true;

	console.log(`Trying to reconnect in ${CONFIG.action.retryDelay / 1000} seconds...\n`);
	cleanup();
	await sleep(CONFIG.action.retryDelay);

	isReconnecting = false;
	createBot();
};

const createBot = (): void => {
	try {
		bot = Mineflayer.createBot({
			host: CONFIG.client.host,
			port: +CONFIG.client.port,
			username: CONFIG.client.username,
			version: (CONFIG.client as { version?: string }).version
		} as const);
	} catch (err) {
		console.error(`Failed to initialize bot: ${err}`);
		void reconnect();
		return;
	}

	bot.once('error', error => {
		console.error(`AFKBot got an error: ${error.message}`);
	});

	bot.once('kicked', rawResponse => {
		console.error(`\n\nAFKbot is disconnected: ${rawResponse}`);
	});

	bot.once('end', () => {
		void reconnect();
	});

	bot.once('spawn', () => {
		console.log('AFKBot spawned and staying online.');

		const changePos = async (): Promise<void> => {
			if (!bot) return;
			const lastAction = getRandom(CONFIG.action.commands) as Mineflayer.ControlState;
			const halfChance: boolean = Math.random() < 0.5;

			console.debug(`${lastAction}${halfChance ? " with sprinting" : ''}`);

			bot.setControlState('sprint', halfChance);
			bot.setControlState(lastAction, true);

			await sleep(CONFIG.action.holdDuration);
			bot?.clearControlStates();
		};

		const changeView = async (): Promise<void> => {
			if (!bot) return;
			const yaw = (Math.random() * Math.PI) - (0.5 * Math.PI);
			const pitch = (Math.random() * Math.PI) - (0.5 * Math.PI);
			await bot.look(yaw, pitch, false);
		};

		loop = setInterval(() => {
			void changeView();
			void changePos();
		}, CONFIG.action.holdDuration);
	});

	bot.once('login', () => {
		console.log(`AFKBot logged in ${bot?.username}\n\n`);
	});
};

export default (): void => {
	createBot();
};
