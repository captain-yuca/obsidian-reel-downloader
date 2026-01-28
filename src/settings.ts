import {App, PluginSettingTab, Setting} from "obsidian";
import ReelDownloaderPlugin from "./main";

export interface ReelDownloaderSettings {
	reelDownloadFolderPath: string;
}

export const DEFAULT_SETTINGS: ReelDownloaderSettings = {
	reelDownloadFolderPath: "downloaded-reels"
}

export class ReelDownloaderSettingTab extends PluginSettingTab {
	plugin: ReelDownloaderPlugin;

	constructor(app: App, plugin: ReelDownloaderPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('Reels Download Folder')
			.setDesc('The folder path in which the reels will be stored.')
			.addText(text => text
				.setPlaceholder('Enter your folder path')
				.setValue(this.plugin.settings.reelDownloadFolderPath)
				.onChange(async (value) => {
					this.plugin.settings.reelDownloadFolderPath = value;
					await this.plugin.saveSettings();
				}));
	}
}
