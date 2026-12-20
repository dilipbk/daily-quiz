import { Avatar } from '../../../design-system/components';
import type { GalleryEntry } from '../entry';

export const avatarEntry: GalleryEntry = {
  'two words, header size': () => <Avatar username="QuietFalcon42" size={36} />,
  'one word': () => <Avatar username="Sam" />,
  underscore: () => <Avatar username="sam_kim" />,
};
