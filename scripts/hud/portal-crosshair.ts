'use strict';

class PortalCrosshair {

    static primaryPortalReticle = $<Image>('#PrimaryPortalReticle')!;
    static secondaryPortalReticle = $<Image>('#SecondaryPortalReticle')!;

    static primaryLastUsedIndicator = $<Image>('#LastUsedPrimaryIndicator')!;
    static secondaryLastUsedIndicator = $<Image>('#LastUsedSecondaryIndicator')!;

	// we should be getting the portal gun colors directly for these values in the future,
    // to allow compat with custom map colors
    static readonly defaultPrimaryColor: string = '#40a0ffff'; // light blue
    static readonly defaultSecondaryColor: string = '#ffa020ff'; // orange
	
    static setPrimaryColor(color: string = this.defaultPrimaryColor) {
        this.primaryPortalReticle.style.washColor = color;
        this.primaryLastUsedIndicator.style.washColor = color;
    }

    static setSecondaryColor(color: string = this.defaultSecondaryColor) {
        this.secondaryPortalReticle.style.washColor = color;
        this.secondaryLastUsedIndicator.style.washColor = color;
    }

    static SetPortalColors() {
        const useCustomColors = GameInterfaceAPI.GetSettingInt('cl_portal_alternate_colors');
        const primaryColorCVar = GameInterfaceAPI.GetSettingColor('cl_portal_sp_primary_color');
        const secondaryColorCVar = GameInterfaceAPI.GetSettingColor('cl_portal_sp_secondary_color');
        if (useCustomColors > 0) {
            this.setPrimaryColor(primaryColorCVar);
            this.setSecondaryColor(secondaryColorCVar);
        } else {
            this.setPrimaryColor(this.defaultPrimaryColor);
            this.setSecondaryColor(this.defaultSecondaryColor);
        }
    }

    static SetReticleOrientation() {
        const swap = GameInterfaceAPI.GetSettingInt('hud_quickinfo_swap') > 0;

        this.primaryPortalReticle.SetHasClass('reticle__portal__alt', swap);
        this.primaryPortalReticle.SetHasClass('reticle__portal', !swap);
        this.primaryLastUsedIndicator.SetHasClass('reticle__lastused_alt', swap);
        this.primaryLastUsedIndicator.SetHasClass('reticle__lastused', !swap);

        this.secondaryPortalReticle.SetHasClass('reticle__portal__alt', !swap);
        this.secondaryPortalReticle.SetHasClass('reticle__portal', swap);
        this.secondaryLastUsedIndicator.SetHasClass('reticle__lastused_alt', !swap);
        this.secondaryLastUsedIndicator.SetHasClass('reticle__lastused', swap);

        //$.Msg(JSON.stringify(WeaponsAPI.GetActiveWeaponInfo()));
    }

    static {
        this.SetPortalColors();
        this.SetReticleOrientation();

        $.RegisterForUnhandledEvent('ReloadPortalSettings', () => {
            this.SetPortalColors();
            this.SetReticleOrientation();
		});
    }

}
