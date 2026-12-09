import { TimeDurationPipe } from "./time-duration.pipe";

describe("TimeDurationPipe", () => {
  const pipe = new TimeDurationPipe();

  it("create an instance", () => {
    expect(pipe).toBeTruthy();
  });

  it("returns 0s for undefined, null and negative values", () => {
    expect(pipe.transform(undefined)).toEqual("0s");
    expect(pipe.transform(null)).toEqual("0s");
    expect(pipe.transform(-5)).toEqual("0s");
  });

  it("returns 0s for zero", () => {
    expect(pipe.transform(0)).toEqual("0s");
  });

  it("formats seconds only", () => {
    expect(pipe.transform(45)).toEqual("45s");
  });

  it("formats minutes and seconds", () => {
    expect(pipe.transform(125)).toEqual("2m 5s");
  });

  it("omits zero-valued parts", () => {
    expect(pipe.transform(3600)).toEqual("1h");
    expect(pipe.transform(86400 + 60)).toEqual("1d 1m");
  });

  it("formats days, hours, minutes and seconds", () => {
    expect(pipe.transform(86400 + 3600 * 2 + 60 * 3 + 4)).toEqual(
      "1d 2h 3m 4s",
    );
  });

  it("ignores fractions of a second", () => {
    expect(pipe.transform(59.9)).toEqual("59s");
  });
});
