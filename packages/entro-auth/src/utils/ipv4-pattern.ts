import * as z from "zod";

const IP_WILDCARD_HOST_PATTERN = /^(?=.*\d)[\d*?.]+$/;
const ipv4Schema = z.ipv4();

/**
 * A wildcard host made only of digits, dots and wildcards (`192.168.*.*`,
 * `10.*`) names an address range, so it admits only an IPv4 address. A plain
 * `*` would otherwise cross `.` and let `192.168.attacker.com` match. Other
 * hosts keep the documented subdomain matching.
 */
export const isAllowedIPv4Host = (
	patternAuthority: string,
	authority: string,
) => {
	const [patternHost = ""] = patternAuthority.split(":");
	if (!IP_WILDCARD_HOST_PATTERN.test(patternHost)) {
		return true;
	}
	const [host = ""] = authority.split(":");
	return z.validate(ipv4Schema, host);
};
