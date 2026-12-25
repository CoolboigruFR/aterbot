import Mineflayer from 'mineflayer';
import { sleep, getRandom } from "./utils.ts";
import CONFIG from "../config.json" assert {type: 'json'};

let loop: NodeJS.Timeout;
let hourlyLeaveTimer: NodeJS.Timeout;
let bot: Mineflayer.Bot;

const STAY_ONLINE_MS = 60 * 60 * 1000; // 1 hour online
const REJOIN_DELAY_MS = 3 * 60 * 1000; // 3 minutes offline

const disconnect = (): void => {
	clearInterval(loop);
	clearTimeout(hourlyLeaveTimer);
	bot?.quit?.();
	bot?.end?.();
};

const reconnect = async (delayMs = CONFIG.action.retryDelay): Promise<void> => {
	console.log(`Trying to reconnect in ${delayMs / 1000} seconds...\n`);

	disconnect();
	await sleep(delayMs);
	createBot();
	return;
};

const createBot = (): void => {
	bot = Mineflayer.createBot({
		host: CONFIG.client.host,
		port: +CONFIG.client.port,
		username: CONFIG.client.username,
		version: (CONFIG.client as { version?: string }).version
	} as const);

	let isScheduledLeave = false;

	bot.once('error', error => {
		console.error(`AFKBot got an error: ${error}`);
	});
	bot.once('kicked', rawResponse => {
		console.error(`\n\nAFKbot is disconnected: ${rawResponse}`);
	});
	bot.once('end', () => {
		const delay = isScheduledLeave ? REJOIN_DELAY_MS : CONFIG.action.retryDelay;
		void reconnect(delay);
	});

	bot.once('spawn', () => {
		console.log('AFKBot spawned. Staying online for 1 hour...');

		// Schedule clean leave after 1 hour
		hourlyLeaveTimer = setTimeout(() => {
			console.log('1 hour reached. Leaving server for 3 minutes...');
			isScheduledLeave = true;
			disconnect();
		}, STAY_ONLINE_MS);

		const changePos = async (): Promise<void> => {
			const lastAction = getRandom(CONFIG.action.commands) as Mineflayer.ControlState;
			const halfChance: boolean = Math.random() < 0.5 ? true : false; // 50% chance to sprint

			console.debug(`${lastAction}${halfChance ? " with sprinting" : ''}`);

			bot.setControlState('sprint', halfChance);
			bot.setControlState(lastAction, true); // starts the selected random action

			await sleep(CONFIG.action.holdDuration);
			bot.clearControlStates();
			return;
		};
		const changeView = async (): Promise<void> => {
			const yaw = (Math.random() * Math.PI) - (0.5 * Math.PI),
				pitch = (Math.random() * Math.PI) - (0.5 * Math.PI);
			
			await bot.look(yaw, pitch, false);
			return;
		};
		
		loop = setInterval(() => {
			changeView();
			changePos();
		}, CONFIG.action.holdDuration);
	});
	bot.once('login', () => {
		console.log(`AFKBot logged in ${bot.username}\n\n`);
	});
};

export default (): void => {
	createBot();
};
