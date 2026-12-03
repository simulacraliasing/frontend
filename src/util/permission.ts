import { FileResponse, NavigatorCapability } from "../api/explorer.ts";
import Boolset from "./boolset.ts";
import CrUri, { Filesystem } from "./uri.ts";

// canCopyMoveTo checks if the files can be copied or moved to the destination.
export function canCopyMoveTo(files: FileResponse[], dst: string, isCopy: boolean): boolean {
  const dstUri = new CrUri(dst);
  const srcUri = new CrUri(files[0].path);
  if (isCopy) {
    return srcUri.fs() == dstUri.fs() && srcUri.fs() == Filesystem.my;
  } else {
    switch (srcUri.fs()) {
      case Filesystem.my:
        return dstUri.fs() == Filesystem.my || dstUri.fs() == Filesystem.trash;
      case Filesystem.share:
        return dstUri.fs() == Filesystem.share && files.every((file) => {
          const uri = new CrUri(file.path);
          return uri.fs() == Filesystem.share && uri.id() == dstUri.id() && uri.elements().length > 0 &&
            new Boolset(file.capability).enabled(NavigatorCapability.move_within_share);
        });
      case Filesystem.trash:
        return dstUri.fs() == Filesystem.my;
    }
  }

  return false;
}
