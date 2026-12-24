'use strict';
class portalCrosshair {

    static portalOneReticle = $<Image>('#PortalOneReticle')!;
    static portalTwoReticle = $<Image>('#PortalTwoReticle')!;

    static portalOneCircle = $<Image>('#PortalOneCircle')!;
    static portalTwoCircle = $<Image>('#PortalTwoCircle')!;

    

    static onLoad() {

        /* set the crosshair color */

        this.portalOneReticle.style.washColor = GameInterfaceAPI.GetSettingColor('cl_portal_sp_primary_color');
        this.portalOneCircle.style.washColor = GameInterfaceAPI.GetSettingColor('cl_portal_sp_primary_color');
        this.portalTwoReticle.style.washColor = GameInterfaceAPI.GetSettingColor('cl_portal_sp_secondary_color');
        this.portalTwoCircle.style.washColor = GameInterfaceAPI.GetSettingColor('cl_portal_sp_secondary_color');

    }


}