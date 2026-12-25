import { AccentsAndDialects } from "../../../common/enums/enums";

const calculateFrames = (accentOrDialect: string) => {
  switch ((accentOrDialect || "").toLowerCase()) {
    case AccentsAndDialects.egyptian.en:
      return 45;
    case AccentsAndDialects.american.en:
      return 38;
    case AccentsAndDialects.british.en:
      return 42;
    default:
      return 45;
  }
};

export default calculateFrames;
