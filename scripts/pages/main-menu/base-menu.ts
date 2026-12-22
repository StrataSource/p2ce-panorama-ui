'use strict';

// Used to defined a map that is wished to be featured on the main menu.
interface FeaturedMap {
	// The background can either be a image, video, or BSP. The code will find the first available one in that order.
	map: string;
	mapVideo: boolean; // If the background is a video.
	addonName: string; // Name of addon or map shown.
	addonLink: string | undefined; // Optional link to addon content that is being shown. Optional for things that aren't publicly available.

	author: {
		name: string; // Name author prefers to be credited by.
		steamID: steamID; // SteamID of author to be used for linking the the user avatar image to the users profile.
	}
}

class BaseMenu {
	static buttons: MenuButton[] = [
		{
			id: 'DevBtn',
			headline: '#MainMenu_Navigation_Developer',
			tagline: '#MainMenu_Navigation_Developer_Tagline',
			dev: true,
			activated: () => {
				$.DispatchEvent('MainMenuOpenNestedPage', 'Dev', 'main-menu/dev/developer', undefined);
			},
			focused: () => {
				this.hideContinueDetails();
			}
		},
		{
			id: 'PlayBtn',
			headline: '#MainMenu_Navigation_Play',
			tagline: '#MainMenu_Navigation_Play_Tagline',
			activated: () => {
				$.DispatchEvent('MainMenuOpenNestedPage', 'Play', 'main-menu/play/play-menu', undefined);
			},
			focused: () => {
				this.hideContinueDetails();
			}
		},
		{
			id: 'CampaignContinueBtn',
			headline: '#MainMenu_Campaigns_MM_Resume',
			tagline: '[PH] ????',
			activated: () => {
				const c = this.savCampaign!;
				const id = `${c.bucket.id}/${c.campaign.id}`;

				$.DispatchEvent('LoadingScreenClearLastMap');
				CampaignAPI.ContinueCampaign(id);
			},
			hovered: () => {
				if (this.isContinueActive) return;
				if (!this.continueBtnEnabled) return;
				if (!this.savCampaign) return;
				if (!this.savChapter) return;
				if (!this.continueBox.IsValid()) return;

				this.isContinueActive = true;

				const meta =
					CampaignAPI.GetCampaignMeta(`${this.savCampaign.bucket.id}/${this.savCampaign.campaign.id}`) ??
					new Map<string, string>();
				if (meta.size === 0) {
					$.Warning('BASE MENU: Meta is invalid!');
				}
				const logoPath = meta.get(CampaignMeta.FULL_LOGO);
				if (logoPath !== undefined) {
					$.DispatchEvent('MainMenuSetLogo', `${getCampaignAssetPath(this.savCampaign)}${logoPath}`);

					const s = meta.get(CampaignMeta.LOGO_HEIGHT) ?? CampaignLogoSizePreset.STANDARD;
					$.DispatchEvent('MainMenuSetLogoSize', s);
				} else if (!isBucketSingleWsCampaign(this.savCampaign.bucket)) {
					$.DispatchEvent('MainMenuSetLogo', '');
				}

				this.continueLogo.AddClass('mainmenu__square-logo__anim');
				this.continueBox.visible = true;
			},
			unhovered: () => {
				this.hideContinueDetails();
			},
			additionalClasses: 'mainmenu__nav__btn__no-gradient',
			focusIsHover: true
		},
		{
			id: 'AddonsBtn',
			headline: '#MainMenu_Navigation_Addons',
			tagline: '#MainMenu_Navigation_Addons_Tagline',
			activated: () => {
				$.DispatchEvent('MainMenuOpenNestedPage', 'Content', 'main-menu/addons', undefined);
			},
			focused: () => {
				this.hideContinueDetails();
			}
		},
		{
			id: 'SettingsKeyboardBtn',
			headline: '#MainMenu_Navigation_Options',
			tagline: '#MainMenu_Navigation_Options_Tagline',
			activated: () => {
				$.DispatchEvent('MainMenuOpenNestedPage', 'Settings', 'main-menu/settings/settings', undefined);
			},
			focused: () => {
				this.hideContinueDetails();
			}
		},
		{
			id: 'QuitBtn',
			headline: '#MainMenu_Navigation_QuitGame',
			tagline: '#MainMenu_Navigation_QuitGame_Tagline',
			activated: () => {
				UiToolkitAPI.ShowGenericPopupTwoOptionsBgStyle(
					$.Localize('#Action_Quit'),
					$.Localize('#Action_Quit_Message'),
					'warning-popup',
					$.Localize('#Action_Quit'),
					() => {
						GameInterfaceAPI.ConsoleCommand('quit');
					},
					$.Localize('#Common_Return'),
					() => {},
					'blur'
				);
			},
			focused: () => {
				this.hideContinueDetails();
			}
		}
	];

	static latestSave: GameSave;
	static savCampaign: CampaignPair | undefined = undefined;
	static savChapter: ChapterInfo | undefined = undefined;
	static isContinueActive: boolean = false;

	static continueBtnEnabled: boolean = false;
	static continueBtnVisible: boolean = false;
	static continueBtn: string = 'CampaignContinueBtn';
	static continueLogo: Image;
	static continueBox = $<Panel>('#ContinueBox')!;
	static continueBoxText = $<Label>('#ContinueSaveTagline')!;
	static continueImg = $<Image>('#ContinueSaveThumb')!;

	static bgMapLoad: uuid | undefined = undefined;
	static progressSchedule: uuid | undefined = undefined;
	static bgAddonButton = $<Button>('#BgCredit')!;
	static bgMapDetailsLabel = $<Label>('#BgMapDetails')!;
	static bgMapAuthorImg = $<Image>('#BgAvatar')!;
	static bgMapProgressBar = $<ProgressBar>('#BgProgressBar')!;

	static movie1 = $<Movie>('#BaseMenuBackgroundMovie1')!;
	static movie2 = $<Movie>('#BaseMenuBackgroundMovie2')!;

	static addonSelection: number = -1;
	// Array of maps to be featured on the P2:CE main menu.
	// TODO: Turn this into a KV3 that can be modified without modifying the script file.
	static featuredAddons: FeaturedMap[] = [
		// { map: 'chmb18_ovg', author: { name: 'Beckeroo', image: 'beckeroo.jpg' } },
		// { map: 'gentle_hum', author: { name: 'Beckeroo', image: 'beckeroo.jpg' } },
		// { map: 'mikatastrophe-dark', author: { name: 'mikatastrophe', image: 'mikatastrophe.png' } }

		{
			map: 'p1_enhanced',
			mapVideo: true,
			addonName: 'Portal 1: Enhanced',
			addonLink: 'https://steamcommunity.com/sharedfiles/filedetails/?id=3709638047',
			author: {
				name: 'Crazy',
				steamID: '76561198041637425'
			}
		},
		{
			map: 'cat_in_the_box',
			mapVideo: true,
			addonName: 'Cat in the Box',
			addonLink: 'https://steamcommunity.com/sharedfiles/filedetails/?id=3717616848',
			author: {
				name: 'kris',
				steamID: '76561197988301106'
			}
		},
		{
			map: 'goo_and_ball',
			mapVideo: true,
			addonName: 'Goo and Ball',
			addonLink: 'https://steamcommunity.com/sharedfiles/filedetails/?id=3845060008',
			author: {
				name: 'ToxicPoison',
				steamID: '76561198288708747'
			}
		},
		{
			map: 'laser_intro',
			mapVideo: true,
			addonName: 'Laser Intro Clean Style',
			addonLink: undefined,
			author: {
				name: 'pivotman319',
				steamID: '76561198167479229'
			}
		},
	];

	static music: uuid | undefined = undefined;

	static onLoad() {
		for (const btn of this.buttons) {
			$.DispatchEvent('MainMenuAddButton', btn);
		}

		$.RegisterForUnhandledEvent('MainBackgroundLoaded', () => {
			this.showPrereleaseWarning();
			if (GameStateAPI.IsPlaytest()) this.showPlaytestConsentPopup();
		});

		$.RegisterForUnhandledEvent('MapUnloaded', () => {
			this.stopMusic();
			$.DispatchEvent('MainMenuHideBackgroundMovie', false);
		});

		$.RegisterForUnhandledEvent('MainMenuModeRequestCleanup', () => {
			this.stopMusic();
			$.DispatchEvent('MainMenuHideBackgroundMovie', false);
		});

		$.RegisterForUnhandledEvent('MainMenuAnimatedSwitch', (c: string) => {
			// TODO: this should be changed in the future for more fluid animation swap
			// TODO: but because of how things work right now, we'll just do it "instantly"
			GameInterfaceAPI.ConsoleCommand('disconnect');
			$.Schedule(0.01, () => {
				$.DispatchEvent('MainMenuSwitchFade', true, true);
				$.Schedule(0.01, () => {
					$.Msg('BASE MENU: Switching campaign');
					if (!CampaignAPI.SetActiveCampaign(c)) {
						$.Warning(`BASE MENU: Failed to set campaign to ${c}!!!!`);
					}
				});
			});
		});

		$.DispatchEvent('MainMenuSetLogo', 'file://{images}/logo.svg');
		$.DispatchEvent('MainMenuSetLogoSize', CampaignLogoSizePreset.STANDARD);

		// create Resume details
		const p = $.CreatePanel('Panel', $.GetContextPanel(), 'MenuBackgroundLayer');
		p.SetReadyForDisplay(false);
		p.LoadLayoutSnippet('MenuBackgroundLayer');
		$.DispatchEvent('MainMenuAddBgPanel', p);
		// Make sure the panels remain in the background for the main menu.
		$.DispatchEvent('MainMenuAddBgPanel', this.movie1);
		$.DispatchEvent('MainMenuAddBgPanel', this.movie2);

		const logo = p.FindChildTraverse('ContinueSaveLogo');
		if (logo) {
			this.continueLogo = logo as Image;
		} else {
			throw new Error('ContinueSaveLogo could not be found.');
		}

		this.setContinueDetails();

		// load featured Background
		this.loadBackground();
		$.DispatchEvent('MainMenuSwitchReverse', false);

		// Play random music track.
		const music = `UIPanorama.Music.P2CE.Menu${Math.floor(Math.random() * 8) + 1}`;
		this.music = $.PlaySoundEvent(music);
	}

	static updateBgProgress() {
		if (this.bgMapProgressBar.value >= this.bgMapProgressBar.max) {
			this.loadBackground();
			return;
		}

		this.bgMapProgressBar.value += 0.1;
		this.progressSchedule = $.Schedule(0.1, this.updateBgProgress.bind(this));
	}

	static switchMovieBackgrounds(src: string) {
		const movie1Visible = this.movie1.visible;
		const activeMovie = movie1Visible ? this.movie1 : this.movie2;
		const nextMovie = movie1Visible ? this.movie2 : this.movie1;

		nextMovie.SetMovie(src);

		activeMovie.style.animation = 'FadeOut 1.5s ease-out 0s 1 normal forwards';
		$.Schedule(1.6, () => {
			activeMovie.visible = false;
			activeMovie.Stop();
		});
		nextMovie.visible = true;
		nextMovie.Play();
		nextMovie.style.animation = 'FadeIn 1.5s ease-out 0s 1 normal forwards';
	}

	static stopMusic() {
		if (this.music) $.StopSoundEvent(this.music);
		this.music = undefined;
	}

	static setContinueDetails() {
		this.continueBtnEnabled = false;
		this.continueBtnVisible = false;
		this.continueBox.visible = false;

		$.DispatchEvent('MainMenuSetButtonProps', this.continueBtn, {
			enabled: this.continueBtnEnabled,
			visible: this.continueBtnVisible
		});

		const saves = GameSavesAPI.GetGameSaves().sort((a, b) => Number(b.fileTime) - Number(a.fileTime));

		this.savCampaign = undefined;
		this.savChapter = undefined;

		if (saves.length === 0) {
			//$.Warning('RESUME: No saves');
			return;
		}

		let savCampaign: CampaignPair | undefined;
		for (const save of saves) {
			savCampaign = CampaignAPI.FindCampaign(save.mapGroup) ?? undefined;
			if (!savCampaign || isSingleWsCampaign(savCampaign) || isP2WS(savCampaign)) {
				continue;
			} else {
				//$.Msg(`RESUME: Eligible save found: ${save.fileName}, ${save.mapName}, ${save.mapGroup}`);
				this.latestSave = save;
				break;
			}
		}

		if (!savCampaign || !this.latestSave) {
			//$.Warning('RESUME: Could not find an eligible latest save');
			return;
		}

		const savChapter: ChapterInfo | undefined =
			this.latestSave.chapter < savCampaign.campaign.chapters.length
				? savCampaign.campaign.chapters[this.latestSave.chapter]
				: undefined;

		if (!savChapter) {
			//$.Warning('RESUME: Map could not be found for Campaign');
			return;
		}

		this.continueImg.SetImage(this.latestSave.screenshotPath);
		const meta =
			CampaignAPI.GetCampaignMeta(`${savCampaign.bucket.id}/${savCampaign.campaign.id}`) ??
			new Map<string, string>();
		if (meta.size === 0) {
			$.Warning('BASE MENU: Meta is invalid!');
		}
		this.continueLogo.SetImage(`${getCampaignAssetPath(savCampaign)}${meta.get(CampaignMeta.SQUARE_LOGO)}`);

		const continueText = $.Localize(savCampaign.campaign.title);

		const date = new Date(Number(this.latestSave.fileTime));
		const chapterName = $.Localize(savChapter.title);

		this.continueBoxText.text = `${chapterName.replace('\n', ': ')}\n${convertTime(date, false)}`;

		this.continueBtnEnabled = true;
		this.continueBtnVisible = true;

		$.DispatchEvent('MainMenuSetButtonProps', this.continueBtn, {
			taglineText: continueText,
			enabled: this.continueBtnEnabled,
			visible: this.continueBtnVisible
		});

		this.savCampaign = savCampaign;
		this.savChapter = savChapter;
	}

	static loadBackground() {
		if (this.addonSelection === -1) {
			this.addonSelection = Math.floor(Math.random() * this.featuredAddons.length);
		} else {
			this.addonSelection++;
			if (this.addonSelection >= this.featuredAddons.length)
				this.addonSelection = 0;
		}

		//$.Msg(`BASE MENU: Rolled background map: ${this.addonSelection}, ${JSON.stringify(this.featuredAddons[this.addonSelection])}`);

		const selectedAddon = this.featuredAddons[this.addonSelection];
		const hasAddonLink: boolean = selectedAddon.addonLink !== undefined && selectedAddon.addonLink.length > 0;
		//$.Msg(`HAS ADDON LINK: ${hasAddonLink}`);
		this.bgAddonButton.enabled = hasAddonLink;

		this.bgAddonButton.SetPanelEvent('onactivate', () => {
			if (!selectedAddon.addonLink || selectedAddon.addonLink.length === 0) return;
			SteamOverlayAPI.OpenURLModal(selectedAddon.addonLink);
		})
		// Show the link tooltip and stop progress bar progression
		this.bgAddonButton.SetPanelEvent('onmouseover', () => {
			if (this.progressSchedule) {
				$.CancelScheduled(this.progressSchedule);
				this.progressSchedule = undefined;
			}

			if (!selectedAddon.addonLink || selectedAddon.addonLink.length === 0)
				return;

			UiToolkitAPI.ShowTextTooltipOnPanel(this.bgAddonButton, $.Localize('#MainMenu_Addons_ViewOnWS'));
		});
		// Resume progress when no longer hovering and hide the tooltip for it
		this.bgAddonButton.SetPanelEvent('onmouseout', () => {
			this.progressSchedule = $.Schedule(0.1, this.updateBgProgress.bind(this));
			UiToolkitAPI.HideTextTooltip();
		});

		this.bgMapDetailsLabel.SetDialogVariable('addonName', selectedAddon.addonName);
		this.bgMapDetailsLabel.SetDialogVariable('authorName', selectedAddon.author.name);
		this.bgMapDetailsLabel.text = $.Localize('#MainMenu_Home_BackgroundCredit', this.bgMapDetailsLabel);
		this.bgMapAuthorImg.SetImage(`file://{images}/menu/featured/author_${selectedAddon.author.name}.png`);

		$.DispatchEvent('MainMenuHideBackgroundMovie', false);
		$.DispatchEvent('MainMenuHideBackgroundImage', true);

		if (!selectedAddon.map || selectedAddon.map.length === 0) {
			$.DispatchEvent('MainMenuSetBackgroundImage', getRandomFallbackImage());
			return;
		}

		// TODO: Reimplement when loading background maps doesn't have issues.
		// if (GameInterfaceAPI.GetMaps().find(map => map.name === selectedAddon.map)) {
		// 	this.loadLiveBg();
		// }
		if (selectedAddon.mapVideo) {
			//$.DispatchEvent('MainMenuShowBackgroundMovie', `file://{videos}/menu/featured/p2ce_background_${selectedAddon.map}.webm`, true);
			this.switchMovieBackgrounds(`file://{videos}/menu/featured/p2ce_background_${selectedAddon.map}.webm`);
		} else {
			$.DispatchEvent('MainMenuShowBackgroundImage', `file://{images}/menu/featured/p2ce_background_${selectedAddon.map}.png`, true);
		}

		this.bgMapProgressBar.value = this.bgMapProgressBar.min;
		this.updateBgProgress();

		$.RegisterForUnhandledEvent('MapLoaded', (map: string, bg: boolean) => {
			if (bg) {
				$.Msg('BASE MENU: Background map load detected. Turning off background image/movie.');
				$.DispatchEvent('MainMenuHideBackgroundImage', true);
				$.DispatchEvent('MainMenuHideBackgroundMovie', false);
			}
		});

		$.DispatchEvent('MainBackgroundLoaded');
	}

	// TODO FIXME: This is currently unused and won't work for everything, example addon maps.
	// TODO FIXME: If a addon map is wished to be featured, then other addon content needs to not be able to break it.
	static loadLiveBg() {
		// load up a random map from our pool
		$.DispatchEvent('MainMenuSetLoadingIndicatorVisibility', true);

		// set fallback
		$.DispatchEvent('MainMenuShowBackgroundImage', undefined, false);

		if (this.bgMapLoad === undefined) {
			this.bgMapLoad = GameInterfaceAPI.RegisterGameEventHandler(
				'map_load_failed',
				(mapName: string, isBackgroundMap: boolean) => {
					if (!isBackgroundMap || mapName !== `maps\\${this.featuredAddons[this.addonSelection].map}.bsp`) return;
					$.Warning('!!!!! Could not load featured background map !!!!!');
					$.Schedule(0.001, () => {
						$.DispatchEvent('MainMenuSwitchReverse', false);
						$.DispatchEvent('MainBackgroundLoaded');
					});
				}
			);
		}

		$.RegisterForUnhandledEvent('MapLoaded', (map: string, bg: boolean) => {
			if (bg && map === `maps\\${this.featuredAddons[this.addonSelection].map}.bsp`) {
				$.DispatchEvent('MainMenuHideBackgroundImage', false);
				$.DispatchEvent('MainMenuSwitchReverse', false);
				$.DispatchEvent('MainBackgroundLoaded');
			} else {
				$.Warning(
					`BASE MENU: Map loaded, but it failed to pass base bg map check. bgLevel = ${this.featuredAddons[this.addonSelection]}, map = ${map}, bg: ${bg}`
				);
			}
		});

		$.Schedule(0.1, () => {
			GameInterfaceAPI.ConsoleCommand('disconnect');
			GameInterfaceAPI.ConsoleCommand(`map_background "${this.featuredAddons[this.addonSelection].map}"`);
		});
	}

	/**
	 * Shows playtest consent form
	 */
	static showPlaytestConsentPopup() {
		if (!DosaHandler.checkDosa('playtestConsent'))
			UiToolkitAPI.ShowCustomLayoutPopupParameters(
				'',
				'file://{resources}/layout/modals/popups/playtest-consent.xml',
				'dosaKey=playtestConsent&dosaNameToken=Dosa_PlaytestConsent&cancelAllowed=false'
			);
	}

	/**
	 * Shows prerelease notice form
	 */
	static showPrereleaseWarning() {
		if (!DosaHandler.checkDosa('prereleaseAck'))
			UiToolkitAPI.ShowCustomLayoutPopupParameters(
				'',
				'file://{resources}/layout/modals/popups/prerelease-warn-dialog.xml',
				'dosaKey=prereleaseAck&dosaNameToken=Dosa_PrereleaseAck&cancelAllowed=false'
			);
	}

	static hideContinueDetails() {
		if (!this.isContinueActive) return;

		this.isContinueActive = false;

		if (!this.continueBox.IsValid()) return;

		$.DispatchEvent('MainMenuSetLogo', 'file://{images}/logo.svg');
		$.DispatchEvent('MainMenuSetLogoSize', CampaignLogoSizePreset.STANDARD);

		this.continueBox.visible = false;

		this.continueLogo.RemoveClass('mainmenu__square-logo__anim');
	}
}
