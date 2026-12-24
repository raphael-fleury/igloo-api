import { describe, expect, it } from "bun:test";
import { pageQueryDto } from "../common.dtos";

describe("pageQueryDto", () => {
    it("coerces query string limits to positive integers", () => {
        expect(pageQueryDto.parse({ limit: "2" })).toEqual({ limit: 2 });
    });

    it("rejects non-positive or non-integer limits", () => {
        expect(pageQueryDto.safeParse({ limit: "0" }).success).toBe(false);
        expect(pageQueryDto.safeParse({ limit: "1.5" }).success).toBe(false);
    });
});
