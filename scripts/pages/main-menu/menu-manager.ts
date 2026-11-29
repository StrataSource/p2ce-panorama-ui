'use strict';

class MenuPage {
	name: string;
	panel: Panel;
	headline?: string;
	tagline?: string;
	invokerPanel?: GenericPanel;

	constructor(name: string, panel: Panel) {
		this.name = name;
		this.panel = panel;
	}

	setLines(headline: string, tagline: string) {
		this.headline = headline;
		this.tagline = tagline;
	}
}

class MenuManager {
	static menuNav = $('#MenuNav')!;
	static menuBackground = $('#MenuModeBackgroundLayer')!;
	static menuForeground = $('#MenuModeForegroundLayer')!;
	static page = $<Panel>('#PageWrap')!;
	static pageBg = $<Panel>('#PageBg')!;
	static pageHeadline = $<Label>('#PageHeadline')!;
	static pageTagline = $<Label>('#PageTagline')!;
	static pageInsert = $<Panel>('#PageInsert')!;
	static pageActions = $<Panel>('#PageActions')!;
	static gradientBar = $<Panel>('#GradientBar')!;
	static controls = $<Panel>('#MenuRootControls')!;
	static logo = $<Image>('#GameFullLogo')!;
	static loadingIndicator = $<Label>('#LoadingIndicator')!;
	static menuContent = $<Panel>('#MenuMainContent')!;
	static pageBlur = $<BaseBlurTarget>('#PageBlur')!;
	static grids = [$<Image>('#GridTexture1')!, $<Image>('#GridTexture2')!];
	static featuredOverlayImg = $<Image>('#MainMenuFeaturedOverlay')!;
	static versionInfo = $<Panel>('#VersionInfo')!;

	static pages: MenuPage[] = [];
	static isLoaded = false;
	static eventsRegistered = false;
	static currentLogo = 'file://{images}/logo.svg';

	static {
		$.RegisterForUnhandledEvent('LayoutReloaded', () => {
			this.closePages();
			this.deleteMenus();
			this.isLoaded = false;
			this.onLoaded();
			$.Schedule(0.1, () => {
				$.DispatchEvent('MainMenuSwitchReverse', true);
			});
		});
	}

	static onLoaded() {
		if (this.isLoaded) return;
		this.isLoaded = true;
		this.featuredOverlayImg.style.animation = 'FeaturedOverlayOut 0.01s linear 0s 1 normal forwards';

		this.currentLogo = '';

		if (!this.eventsRegistered) {
			// this is for campaign-menu, see there for more info
			UiToolkitAPI.GetGlobalObject()['FirstCampaignLoaded'] = false;

			$.RegisterForUnhandledEvent('MainMenuAddButton', (btn: MenuButton) => {
				if (btn.dev && !GameInterfaceAPI.GetSettingBool('developer')) {
					return;
				}

				const b = constructMenuButton(btn);
				b.SetParent(this.menuNav);
				b.SetReadyForDisplay(true);
				this.updateFocus();
			});

			$.RegisterForUnhandledEvent('MainMenuFirstButtonFocus', () => {
				this.updateFocus();
			});

			$.RegisterForUnhandledEvent('MainMenuSetButtonProps', (btn: string, props: MenuButtonProps) => {
				if (btn.length === 0) return;

				const btnPanel = this.menuNav.FindChild<Button>(btn);

				if (!btnPanel) {
					$.Warning(`Can't find ${btn}`);
					return;
				}

				if (props.taglineText) {
					const taglinePanel = btnPanel.FindChildTraverse<Label>(`${btn}_Tagline`);
					if (taglinePanel) {
						taglinePanel.text = props.taglineText;
					}
				}

				if (props.enabled !== undefined) {
					btnPanel.enabled = props.enabled;
				}

				if (props.visible !== undefined) {
					btnPanel.visible = props.visible;
				}
			});

			// FIXME: I HATE YOU UITOOLKITAPI YOU SUCK MAJOR ????
			// JS Context's panel is not getting assigned correctly causing nullptr crash
			$.RegisterForUnhandledEvent('MainMenuNotifFailLoad', () => {
				$.DispatchEvent('MainMenuSwitchReverse', true);
				$.DispatchEvent('MainMenuCloseAllPages');
				UiToolkitAPI.ShowGenericPopupOk(
					$.Localize('#MainMenu_Campaigns_LoadFailed_Title'),
					$.Localize('#MainMenu_Campaigns_LoadFailed_Description'),
					'generic-popup',
					() => {}
				);
			});

			$.RegisterForUnhandledEvent('MainMenuAddBgPanel', (panel: Panel) => {
				panel.SetParent(this.menuBackground);
				panel.SetReadyForDisplay(true);
			});

			$.RegisterForUnhandledEvent('ShowMainMenu', () => {
				this.menuContent.AddClass('mainmenu__menu__t-prop');
				this.menuContent.RemoveClass('mainmenu__menu__anim');
				$.DispatchEvent('MainMenuSwitchFade', true, true);
				this.openMenuMode();
			});

			$.RegisterForUnhandledEvent('HideMainMenu', () => {
				// ensure that no kind of loading blur can be active when we disappear
				$.DispatchEvent('MainMenuSwitchReverse', true);
				this.closePages();
				this.deleteMenus();
				this.menuContent.RemoveClass('mainmenu__menu__t-prop');
				this.menuContent.AddClass('mainmenu__menu__anim');
			});

			$.RegisterForUnhandledEvent('ShowPauseMenu', () => {
				this.menuContent.AddClass('mainmenu__menu__t-prop');
				this.menuContent.RemoveClass('mainmenu__menu__anim');
				this.openMenuMode();
			});

			$.RegisterForUnhandledEvent('HidePauseMenu', () => {
				this.closePages();
				this.deleteMenus();
				this.menuContent.RemoveClass('mainmenu__menu__t-prop');
				this.menuContent.AddClass('mainmenu__menu__anim');
			});

			$.RegisterForUnhandledEvent('MainMenuOpenNestedPage', this.navigateToPage.bind(this));

			$.RegisterForUnhandledEvent('MainMenuSetPageLines', this.onMenuSetPageLines.bind(this));

			$.RegisterForUnhandledEvent('MainMenuCloseAllPages', this.closePages.bind(this));

			$.RegisterEventHandler('Cancelled', $.GetContextPanel(), () => {
				// Resume game in pause menu mode
				if (GameInterfaceAPI.GetGameUIState() === GameUIState.PAUSEMENU) {
					// Has to be on the root menu in order to resume
					if (this.pages.length > 0) this.navigateBack();
					else $.DispatchEvent('MainMenuResumeGame');
				} else {
					// Exit current page
					this.navigateBack();
				}
			});

			$.RegisterForUnhandledEvent('MainMenuSetLogo', (logo: string) => {
				if (logo && logo.length > 0) {
					if (logo === 'file://{images}/logo.svg') {
						if (WorkshopAPI.IsWorkshopToolsMode()) {
							logo = 'file://{images}/logo_sdk.svg';
						} else if (Math.random() < 0.001) {
							logo = 'file://{images}/the_objectively_better_logo.png';
						}
					}

					if (logo !== this.currentLogo) {
						this.logo.style.animation = 'FadeIn 0.2s ease-out 0s 1 normal forwards';
						const kfs = this.logo.CreateCopyOfCSSKeyframes('FadeIn');
						this.logo.UpdateCurrentAnimationKeyframes(kfs);
					}

					this.logo.SetImage(logo);
					this.currentLogo = logo;
				} else {
					this.logo.style.animation = 'FadeOut 0.2s ease-out 0s 1 normal forwards';
					const kfs = this.logo.CreateCopyOfCSSKeyframes('FadeOut');
					this.logo.UpdateCurrentAnimationKeyframes(kfs);
					this.currentLogo = '';
				}
			});

			$.RegisterForUnhandledEvent('MainMenuSetLogoSize', (size: string) => {
				switch (size) {
					default:
						$.Warning(`Cannot determine logo size! Was given: '${size}'`);
					// eslint-disable-next-line no-fallthrough
					case CampaignLogoSizePreset.STANDARD:
						this.logo.style.height = '130px';
						break;

					case CampaignLogoSizePreset.LARGE:
						this.logo.style.height = '240px';
						break;
				}
			});

			$.RegisterForUnhandledEvent('MainMenuShowFeaturedOverlay', (image: string) => {
				this.featuredOverlayImg.style.animation = 'FeaturedOverlayOut 0.01s linear 0s 1 normal forwards';
				this.featuredOverlayImg.SetImage(image);
				this.featuredOverlayImg.style.animation = 'FeaturedOverlayIn 0.25s ease-in-out 0s 1 normal forwards';
			});

			$.RegisterForUnhandledEvent('MainMenuHideFeaturedOverlay', () => {
				this.featuredOverlayImg.style.animation = 'FeaturedOverlayOut 0.25s ease-in-out 0s 1 normal forwards';
			});

			// CC
			// This is here because CC panel reconstructs itself
			// which will re register these events. Don't want that!
			$.RegisterConVarChangeListener('cc_panorama_entry_margin', (value: string) => {
				$.DispatchEvent('ReloadCCSettings');
			});
			$.RegisterConVarChangeListener('cc_panorama_font_size', (value: string) => {
				$.DispatchEvent('ReloadCCSettings');
			});
			$.RegisterConVarChangeListener('cc_panorama_bg_opacity', (value: string) => {
				$.DispatchEvent('ReloadCCSettings');
			});

			$.RegisterForUnhandledEvent('MainMenuSetPauseBlur', (doBlur: boolean) => {
				if (doBlur) {
					this.gradientBar.style.animation = 'FadeIn 0.1s linear 0s 1 normal forwards';

					// FIXME:
					// cant do this because when it fully fades out, panorama will
					// collapse it and will reclaim the layout space, which will shove
					// setting sliders a considerable distance
					//
					// for some reason changing the opacity thru an animation prop
					// instead of a transition doesnt do this, but if i do that,
					// the transition property loses the ability to change the
					// opacity which is SOOOOOOOOOOOOOOOO MUCH FUN!!!!!!!!
					//this.pageHeadline.AddClass('mainmenu__page-controls__anim');
					//this.pageTagline.AddClass('mainmenu__page-controls__anim');
					//this.pageActions.AddClass('mainmenu__page-controls__anim');

					for (const grid of this.grids) {
						grid.style.opacity = 0.25;
					}

					this.showPageBlur();
				} else {
					this.gradientBar.style.animation = 'FadeOut 0.1s linear 0s 1 normal forwards';

					//this.pageHeadline.RemoveClass('mainmenu__page-controls__anim');
					//this.pageTagline.RemoveClass('mainmenu__page-controls__anim');
					//this.pageActions.RemoveClass('mainmenu__page-controls__anim');

					for (const grid of this.grids) {
						grid.style.opacity = 0;
					}

					this.hidePageBlur();
				}
			});

			$.RegisterForUnhandledEvent('GameDisconnection', (reason: string) => {
				$.Msg(`User disconnected with reason: "${reason}"`);

				if (reason.length > 1) return; // Standard self user disconnects. Period is included by default so check for message is more than one character.

				$.PlaySoundEvent('UIPanorama.P2CE.MenuError');
				UiToolkitAPI.ShowGenericPopupOk(
					'[HC] Disconnected From Server',
					reason,
					'bad-popup',
					() => { }
				);
			});

			// will be undone next switch
			$.RegisterForUnhandledEvent('MainMenuHideNav', (instant: boolean | undefined) => {
				if (instant) {
					this.menuContent.visible = false;
				}
			});

			$.RegisterForUnhandledEvent('PanoramaComponent_P2CELobby_LobbyJoinInProgress', () => {
				UiToolkitAPI.CloseAllVisiblePopups();
				this.closePages();
				UiToolkitAPI.ShowCustomLayoutPopupParameters(
					'wait',
					'file://{resources}/layout/modals/popups/wait.xml',
					'title=[HC] Please Wait&desc=[HC] Joining Lobby...'
				);
			});

			$.RegisterForUnhandledEvent('PanoramaComponent_P2CELobby_LobbyJoinFailed', (lobby: steamID, reason: string) => {
				UiToolkitAPI.CloseAllVisiblePopups();
				UiToolkitAPI.ShowGenericPopupOk(
					'[HC] Failed To Join Lobby',
					reason,
					'bad-popup',
					() => {}
				);
			});

			$.RegisterForUnhandledEvent('PanoramaComponent_P2CELobby_LobbyJoined', () => {
				UiToolkitAPI.CloseAllVisiblePopups();
				this.openMenuMode();
				this.closePages();
			});

			$.RegisterForUnhandledEvent('PanoramaComponent_P2CELobby_LobbyLeft', () => {
				UiToolkitAPI.CloseAllVisiblePopups();
				this.openMenuMode();
				this.closePages();
			});

			installImageFallbackHandler(this.logo);

			const registerCampaignSwitch = () => {
				$.RegisterForUnhandledEvent(
					'PanoramaComponent_Campaign_OnActiveCampaignChanged',
					(campaign: string | null) => {
						if (P2CELobbyAPI.IsInLobby()) {
							return;
						}
						$.Msg(`MENU MANAGER: Campaign switch event recognized, changing to: ${campaign}`);
						this.closePages();
						// dont play the fade animation if it's an autogen'd campaign
						// we jump into it directly and this would cause the unblur anim
						// to play when we open the pause menu
						if (
							campaign === null ||
							!campaign.startsWith('auto_') ||
							!campaign.startsWith('addon:p2ce_p2ws')
						) {
							$.DispatchEvent('MainMenuSwitchFade', false, true);
						}
						this.openMenuMode();
					}
				);
			};
			if (GameInterfaceAPI.GetSettingString('campaign_default').length === 0) {
				registerCampaignSwitch();
			} else {
				$.Schedule(0.1, () => {
					registerCampaignSwitch();
				});
			}

			$.RegisterForUnhandledEvent('ChangeVersionInfoPosition', (position: number) => {
				switch (position) {
					case 1:
						this.versionInfo.style.align = 'left top';
						break;
					case 2:
						this.versionInfo.style.align = 'right top';
						break;
					case 3:
						this.versionInfo.style.align = 'left bottom';
						break;
					case 0:
					default:
						this.versionInfo.style.align = 'right bottom';
						break;
				}
			});

			MenuAnimation.init();

			this.eventsRegistered = true;
		}

		this.loadingIndicator.visible = true;
		$.DispatchEvent('MainMenuSwitchFade', true, true);

		this.openMenuMode();

		UiToolkitAPI.CloseAllVisiblePopups();
	}

	static updateFocus() {
		// Select first enabled button.
		for (const child of this.menuNav.Children()) {
			if (child.enabled) {
				child.SetFocus();
				break;
			}
		}
	}

	static deleteMenus() {
		$.DispatchEvent('MainMenuModeRequestCleanup');

		this.menuNav.RemoveAndDeleteChildren();
		this.menuBackground.RemoveAndDeleteChildren();
		this.menuForeground.RemoveAndDeleteChildren();
	}

	static openMenuMode() {
		if (this.menuForeground.GetChildCount() > 0 || this.menuBackground.GetChildCount() > 0) {
			$.Warning('MENU MANAGER: Menus are still active. Deleting them.');
			this.deleteMenus();
		}

		this.menuContent.visible = true;
		$.GetContextPanel().RemoveClass('menutype__voting-portal2');
		$.GetContextPanel().RemoveClass('menutype__voting-p2ce');

		let p: Panel | undefined = undefined;
		switch (GameInterfaceAPI.GetGameUIState()) {
			case GameUIState.MAINMENU: {
				if (P2CELobbyAPI.IsInLobby()) {
					p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_LobbyMenu');
					p.LoadLayout('file://{resources}/layout/pages/main-menu/lobby-menu.xml', false, false);
				} else if (CampaignAPI.IsCampaignActive()) {
					p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_CampaignMenu');
					p.LoadLayout('file://{resources}/layout/pages/main-menu/campaign-menu.xml', false, false);
				} else {
					p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_MainMenu');
					p.LoadLayout('file://{resources}/layout/pages/main-menu/base-menu.xml', false, false);
				}
				break;
			}

			case GameUIState.PAUSEMENU: {
				// HACKKKKKKK OH MY GOD!!!!
				let newApiPresent = false;
				try {
					Portal2WorkshopAPI.GetNumMaps();
					newApiPresent = true;
				} catch (error) {}
				if (newApiPresent && Portal2WorkshopAPI.IsRatingMap()) {
					$.GetContextPanel().AddClass('menutype__voting-portal2');
					p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_VotingMenuPortal2');
					p.LoadLayout('file://{resources}/layout/pages/main-menu/voting-p2.xml', false, false);
				} else if (CampaignAPI.IsRatingCampaign()) {
					$.GetContextPanel().AddClass('menutype__voting-p2ce');
					p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_VotingMenuP2CE');
					p.LoadLayout('file://{resources}/layout/pages/main-menu/voting-p2ce.xml', false, false);
				} else {
					const c = CampaignAPI.GetActiveCampaign();
					if (c && c.campaign.multiplayer) {
						p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_MultiPauseMenu');
						p.LoadLayout('file://{resources}/layout/pages/main-menu/mp-pause-menu.xml', false, false);
					} else {
						p = $.CreatePanel('Panel', this.menuForeground, 'MenuMode_PauseMenu');
						p.LoadLayout('file://{resources}/layout/pages/main-menu/pause-menu.xml', false, false);
					}
				}
				break;
			}

			default:
				$.Warning("MENU MANAGER: Don't know which menu to open for this UI state! Doing nothing!");
				break;
		}
		if (p) {
			p.SetReadyForDisplay(true);
		}
	}

	static onMenuSetPageLines(headline: string, tagline: string) {
		this.pageHeadline.text = headline;
		this.pageTagline.text = tagline;

		if (this.pages.length > 0) {
			this.pages[this.pages.length - 1].setLines(headline, tagline);
		}
	}

	// animate a 'flash' on the page header texts
	static flashPageLines() {
		// TODO: use keyframe anims
		//const kfs = this.pageHeadline.CreateCopyOfCSSKeyframes('FadeIn');
		//this.pageHeadline.UpdateCurrentAnimationKeyframes(kfs);
		//this.pageTagline.UpdateCurrentAnimationKeyframes(kfs);

		// remove the property setting the transitions
		this.pageHeadline.RemoveClass('mainmenu__page-controls__t-prop');
		this.pageTagline.RemoveClass('mainmenu__page-controls__t-prop');
		// set the blur
		this.pageHeadline.AddClass('mainmenu__page-controls__flash');
		this.pageTagline.AddClass('mainmenu__page-controls__flash');
		// return the transition properties and remove the blur
		$.Schedule(0.001, () => {
			this.pageHeadline.AddClass('mainmenu__page-controls__t-prop');
			this.pageTagline.AddClass('mainmenu__page-controls__t-prop');
			this.pageHeadline.RemoveClass('mainmenu__page-controls__flash');
			this.pageTagline.RemoveClass('mainmenu__page-controls__flash');
		});
	}

	// open a page, handles nested pages and receives calls via events from other pages
	// note: page headline/tagline are set by the corresponding page script, not here
	static navigateToPage(tab: string, xmlName: string, invokerPanel?: GenericPanel) {
		if (
			this.pages.find((v: MenuPage) => {
				return v.name === tab;
			})
		) {
			$.Warning(`MENU MANAGER: Page '${tab}' already exists, rejecting request to open the page.`);
			return;
		}

		// hide the previous page
		if (this.pages.length > 0) {
			const priorPage = this.pages[this.pages.length - 1];
			if (priorPage.panel.IsValid()) {
				//priorPage.panel.visible = false;
				priorPage.panel.AddClass('mainmenu__page__back-anim');
			}
		}

		// create the new page
		const newPanel = $.CreatePanel('Panel', this.pageInsert, tab);
		const newPage = new MenuPage(tab, newPanel);

		if (invokerPanel) {
			newPage.invokerPanel = invokerPanel;
		} else if (this.pages.length === 0) {
			for (const btn of this.menuNav.Children()) {
				if (btn.HasKeyFocus()) {
					newPage.invokerPanel = btn;
					break;
				}
			}
		}

		this.pages.push(newPage);
		newPanel.LoadLayout(`file://{resources}/layout/pages/${xmlName}.xml`, false, false);
		// this is required for animations to play correctly on pages
		// not originally accessible via a menu
		if (!newPanel.HasClass('mainmenu__page')) {
			newPanel.AddClass('mainmenu__page');
		}
		newPanel.RegisterForReadyEvents(true);
		newPanel.AddClass('mainmenu__page__anim');
		newPanel.SetFocus();

		stripDevTagsFromLabels(newPanel);
		setExperimentalFeatures(newPanel);

		// hide menu elements, only done on root level
		if (this.pages.length === 1) {
			this.showPage();
		} else {
			// 'flash' the pagelines
			this.flashPageLines();
		}
	}

	static showPageBlur() {
		this.pageBlur.AddClass('anim-menu-page-blur');
		this.pageBlur.RemoveClass('anim-menu-page-blur-reverse');
	}

	static hidePageBlur() {
		this.pageBlur.AddClass('anim-menu-page-blur-reverse');
		this.pageBlur.RemoveClass('anim-menu-page-blur');
	}

	// show page container
	static showPage() {
		this.controls.AddClass('mainmenu__nav__anim');
		this.page.hittest = true;
		this.page.hittestchildren = true;

		this.pageHeadline.AddClass('mainmenu__page-controls__anim');
		this.pageTagline.AddClass('mainmenu__page-controls__anim');
		this.pageActions.AddClass('mainmenu__page-controls__anim');

		this.gradientBar.AddClass('mainmenu__gradient-bar__anim');
		this.page.AddClass('mainmenu__normal-page-container');
		this.page.RemoveClass('mainmenu__wide-page-container');
		this.pageBg.style.animation = 'FadeOut 0.2s ease-out 0s 1 reverse forwards';
		this.menuForeground.style.animation = 'FadeOut 0.1s linear 0s 1 normal forwards';

		this.showPageBlur();
	}

	// hide page container
	static hidePage() {
		this.controls.RemoveClass('mainmenu__nav__anim');
		this.pageHeadline.RemoveClass('mainmenu__page-controls__anim');
		this.pageTagline.RemoveClass('mainmenu__page-controls__anim');
		this.pageActions.RemoveClass('mainmenu__page-controls__anim');

		this.page.hittest = false;
		this.page.hittestchildren = false;
		this.gradientBar.RemoveClass('mainmenu__gradient-bar__anim');
		this.pageBg.style.animation = 'FadeOut 0.2s ease-out 0s 1 normal forwards';
		this.menuForeground.style.animation = 'FadeIn 0.25s linear 0s 1 normal forwards';

		this.hidePageBlur();
	}

	static reversePageAnim(panel: GenericPanel) {
		$.RegisterEventHandler('PropertyTransitionEnd', panel, (panelName, propertyName) => {
			if (panel.id === panelName && propertyName === 'transform') {
				if (panel.IsTransparent()) {
					panel.DeleteAsync(0);
				}
			}
		});
		panel.RemoveClass('mainmenu__page__anim');
	}

	// pop top page, returning to main menu if applicable
	static navigateBack() {
		if (this.pages.length === 0) return;

		// delete the current page
		const currentPage = this.pages.pop();
		let noResetFocus = false;

		if (currentPage) {
			$.DispatchEvent('MainMenuPagePreClose', currentPage.name);
			if (currentPage.name === 'Settings') $.DispatchEvent('SettingsSave');
			if (currentPage.panel.IsValid()) this.reversePageAnim(currentPage.panel);

			if (
				currentPage.invokerPanel &&
				currentPage.invokerPanel.IsValid() &&
				currentPage.invokerPanel.visible &&
				currentPage.invokerPanel.enabled
			) {
				noResetFocus = true;
				currentPage.invokerPanel.SetFocus();
				$.Msg(`MENU MANAGER: Setting focus to ${currentPage.invokerPanel.id}`);
			}
		}

		if (this.pages.length > 0) {
			const nowPage = this.pages[this.pages.length - 1];

			if (!nowPage.panel.IsValid()) return;

			// set directly to avoid placing the lines back haha
			if (nowPage?.headline && nowPage?.tagline) {
				this.pageHeadline.text = nowPage.headline;
				this.pageTagline.text = nowPage.tagline;
			}

			// restore the lower level page
			nowPage.panel.RemoveClass('mainmenu__page__back-anim');
			this.flashPageLines();

			if (!currentPage || !currentPage.invokerPanel) nowPage.panel.SetFocus();

			if (currentPage?.panel.IsValid()) {
				$.DispatchEvent('MainMenuPageClosed', currentPage ? currentPage.panel.id : undefined, nowPage.panel.id);
			}
		} else {
			// no more pages
			this.hidePage();
			$.DispatchEvent('MainMenuFullBackNav');

			if (!noResetFocus) $.DispatchEvent('MainMenuSetFocus');

			if (currentPage?.panel.IsValid()) {
				$.DispatchEvent('MainMenuPageClosed', currentPage ? currentPage.panel.id : undefined, undefined);
			}
		}
	}

	// pops all pages
	static closePages() {
		while (this.pages.length > 0) {
			this.navigateBack();
		}
	}

	static onMenuFocused() {
		const c = this.menuNav.Children();
		if (c.length > 0) {
			c[0].SetFocus();
		}
	}
}
