import * as RNWeb from 'react-native-web';
export {View,StyleSheet} from './_native';
const native = RNWeb as any;
export const Animated = native.Animated;
export const Easing = native.Easing;
export const Modal = native.Modal;
export const useWindowDimensions = native.useWindowDimensions as () => {width:number;height:number};
export const AccessibilityInfo = native.AccessibilityInfo as {
  isReduceMotionEnabled():Promise<boolean>;
  announceForAccessibility(message:string):void;
  addEventListener(name:string,callback:(value:boolean)=>void):{remove():void};
};
