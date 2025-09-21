// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import {PartyCoolerTicket} from "../src/PartyCoolerTicket_Advanced.sol";

contract PartyCoolerTicketDeploy is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);

        PartyCoolerTicket ticket = new PartyCoolerTicket();
        console2.log("PartyCoolerTicket deployed at:", address(ticket));

        vm.stopBroadcast();
    }
}


