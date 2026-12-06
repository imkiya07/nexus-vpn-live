-- CreateEnum
CREATE TYPE "ServerProtocol" AS ENUM ('OPENVPN', 'WIREGUARD');

-- AlterTable
ALTER TABLE "ManualServer" ADD COLUMN     "addressRange" TEXT NOT NULL DEFAULT '10.8.0.0/24',
ADD COLUMN     "dnsServers" TEXT NOT NULL DEFAULT '1.1.1.1',
ADD COLUMN     "endpointHost" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "endpointPort" INTEGER NOT NULL DEFAULT 51820,
ADD COLUMN     "mtu" INTEGER NOT NULL DEFAULT 1420,
ADD COLUMN     "protocol" "ServerProtocol" NOT NULL DEFAULT 'OPENVPN',
ADD COLUMN     "serverPublicKey" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "WireGuardPeer" (
    "id" TEXT NOT NULL,
    "deviceKeyId" TEXT NOT NULL,
    "serverId" TEXT NOT NULL,
    "clientPublicKey" TEXT NOT NULL,
    "clientPrivateKeyEncrypted" TEXT NOT NULL,
    "tunnelIp" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WireGuardPeer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WireGuardPeer_deviceKeyId_serverId_key" ON "WireGuardPeer"("deviceKeyId", "serverId");

-- CreateIndex
CREATE UNIQUE INDEX "WireGuardPeer_serverId_tunnelIp_key" ON "WireGuardPeer"("serverId", "tunnelIp");

-- AddForeignKey
ALTER TABLE "WireGuardPeer" ADD CONSTRAINT "WireGuardPeer_deviceKeyId_fkey" FOREIGN KEY ("deviceKeyId") REFERENCES "DeviceKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WireGuardPeer" ADD CONSTRAINT "WireGuardPeer_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "ManualServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
