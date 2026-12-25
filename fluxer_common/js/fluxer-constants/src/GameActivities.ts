// SPDX-License-Identifier: AGPL-3.0-or-later

export interface GameDefinition {
	readonly name: string;
	readonly processes: ReadonlyArray<string>;
	readonly windowTitle?: RegExp;
}

/**
 * The games a client may publish. Only these names ever reach another person, so nobody can put free text into the
 * activity on their profile. Process names are lowercase. Games that share a process are told apart by window title.
 */
export const GAME_ACTIVITY_CATALOG = {
	storm_client: {name: 'Storm Client', processes: ['javaw.exe', 'java.exe'], windowTitle: /^Storm ?Client\b/i},
	lunar_client: {name: 'Lunar Client', processes: ['javaw.exe', 'java.exe'], windowTitle: /^Lunar Client\b/i},
	badlion_client: {name: 'Badlion Client', processes: ['javaw.exe', 'java.exe'], windowTitle: /^Badlion\b/i},
	feather_client: {name: 'Feather Client', processes: ['javaw.exe', 'java.exe'], windowTitle: /^Feather\b/i},
	minecraft: {name: 'Minecraft', processes: ['javaw.exe', 'java.exe'], windowTitle: /^Minecraft\b(?! Launcher)/i},
	minecraft_bedrock: {name: 'Minecraft Bedrock', processes: ['minecraft.windows.exe']},
	counter_strike_2: {name: 'Counter-Strike 2', processes: ['cs2.exe']},
	valorant: {name: 'VALORANT', processes: ['valorant-win64-shipping.exe']},
	league_of_legends: {name: 'League of Legends', processes: ['league of legends.exe']},
	fortnite: {name: 'Fortnite', processes: ['fortniteclient-win64-shipping.exe']},
	roblox: {name: 'Roblox', processes: ['robloxplayerbeta.exe']},
	fivem: {name: 'FiveM', processes: ['fivem.exe']},
	gta_v: {name: 'Grand Theft Auto V', processes: ['gta5.exe', 'gta5_enhanced.exe']},
	rocket_league: {name: 'Rocket League', processes: ['rocketleague.exe']},
	apex_legends: {name: 'Apex Legends', processes: ['r5apex.exe', 'r5apex_dx12.exe']},
	overwatch_2: {name: 'Overwatch 2', processes: ['overwatch.exe']},
	rainbow_six_siege: {name: 'Rainbow Six Siege', processes: ['rainbowsix.exe', 'rainbowsix_vulkan.exe']},
	call_of_duty: {name: 'Call of Duty', processes: ['cod.exe']},
	pubg: {name: 'PUBG: BATTLEGROUNDS', processes: ['tslgame.exe']},
	dota_2: {name: 'Dota 2', processes: ['dota2.exe']},
	rust: {name: 'Rust', processes: ['rustclient.exe']},
	escape_from_tarkov: {name: 'Escape from Tarkov', processes: ['escapefromtarkov.exe']},
	dead_by_daylight: {name: 'Dead by Daylight', processes: ['deadbydaylight-win64-shipping.exe']},
	ea_fc_26: {name: 'EA SPORTS FC 26', processes: ['fc26.exe']},
	ea_fc_25: {name: 'EA SPORTS FC 25', processes: ['fc25.exe']},
	fall_guys: {name: 'Fall Guys', processes: ['fallguys_client_game.exe']},
	among_us: {name: 'Among Us', processes: ['among us.exe']},
	terraria: {name: 'Terraria', processes: ['terraria.exe']},
	stardew_valley: {name: 'Stardew Valley', processes: ['stardew valley.exe']},
	palworld: {name: 'Palworld', processes: ['palworld-win64-shipping.exe']},
	phasmophobia: {name: 'Phasmophobia', processes: ['phasmophobia.exe']},
	sea_of_thieves: {name: 'Sea of Thieves', processes: ['sotgame.exe']},
	genshin_impact: {name: 'Genshin Impact', processes: ['genshinimpact.exe']},
	red_dead_redemption_2: {name: 'Red Dead Redemption 2', processes: ['rdr2.exe']},
	cyberpunk_2077: {name: 'Cyberpunk 2077', processes: ['cyberpunk2077.exe']},
	elden_ring: {name: 'ELDEN RING', processes: ['eldenring.exe']},
	witcher_3: {name: 'The Witcher 3: Wild Hunt', processes: ['witcher3.exe']},
	euro_truck_simulator_2: {name: 'Euro Truck Simulator 2', processes: ['eurotrucks2.exe']},
	farming_simulator_25: {name: 'Farming Simulator 25', processes: ['farmingsimulator2025game.exe']},
	world_of_warcraft: {name: 'World of Warcraft', processes: ['wow.exe', 'wowclassic.exe']},
	geometry_dash: {name: 'Geometry Dash', processes: ['geometrydash.exe']},
	osu: {name: 'osu!', processes: ['osu!.exe']},
} as const satisfies Record<string, GameDefinition>;

export type GameActivityId = keyof typeof GAME_ACTIVITY_CATALOG;

export const GAME_ACTIVITY_IDS = Object.keys(GAME_ACTIVITY_CATALOG) as [GameActivityId, ...Array<GameActivityId>];

/** The Minecraft version is the only extra a client may send. */
export const GAME_ACTIVITY_VERSION_PATTERN = /^\d{1,2}\.\d{1,2}(?:\.\d{1,2})?$/;

/** A client repeats its activity well within this time, and one that stops shows nothing afterwards. */
export const GAME_ACTIVITY_TTL_SECONDS = 180;

const MINECRAFT_TITLE_VERSION =
	/\bMinecraft\*? (\d{1,2}\.\d{1,2}(?:\.\d{1,2})?)\b|\b(1\.(?:[7-9]|1\d|2[01])(?:\.\d{1,2})?|2[6-9]\.\d{1,2}(?:\.\d{1,2})?)\b/i;

export interface GameProcess {
	readonly name: string;
	readonly windowTitle?: string;
}

export interface DetectedGame {
	readonly game: GameActivityId;
	readonly version: string | null;
}

function gameDefinition(game: GameActivityId): GameDefinition {
	return GAME_ACTIVITY_CATALOG[game];
}

/** Whether telling this process apart from others needs its window title. */
export function gameProcessNeedsWindowTitle(processName: string): boolean {
	const name = processName.toLowerCase();
	return GAME_ACTIVITY_IDS.some((game) => {
		const definition = gameDefinition(game);
		return definition.windowTitle !== undefined && definition.processes.includes(name);
	});
}

function detectProcess(process: GameProcess): DetectedGame | null {
	const name = process.name.toLowerCase();
	for (const game of GAME_ACTIVITY_IDS) {
		const definition = gameDefinition(game);
		if (!definition.processes.includes(name)) continue;
		if (definition.windowTitle === undefined) return {game, version: null};
		const title = process.windowTitle ?? '';
		if (!definition.windowTitle.test(title)) continue;
		const match = MINECRAFT_TITLE_VERSION.exec(title);
		return {game, version: match?.[1] ?? match?.[2] ?? null};
	}
	return null;
}

/** Keeps the game that was already shown while it still runs, so a second one does not make the card jump. */
export function detectGame(
	processes: ReadonlyArray<GameProcess>,
	current: GameActivityId | null = null,
): DetectedGame | null {
	const detected = processes.map(detectProcess).filter((entry): entry is DetectedGame => entry !== null);
	return detected.find((entry) => entry.game === current) ?? detected[0] ?? null;
}
